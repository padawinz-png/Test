package com.padawinz.bgplayer

import android.net.Uri
import android.os.Bundle
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import org.schabi.newpipe.extractor.Image
import org.schabi.newpipe.extractor.InfoItem
import org.schabi.newpipe.extractor.Page
import org.schabi.newpipe.extractor.ServiceList
import org.schabi.newpipe.extractor.StreamingService.LinkType
import org.schabi.newpipe.extractor.linkhandler.SearchQueryHandler
import org.schabi.newpipe.extractor.playlist.PlaylistInfo
import org.schabi.newpipe.extractor.search.SearchInfo
import org.schabi.newpipe.extractor.services.youtube.linkHandler.YoutubeSearchQueryHandlerFactory
import org.schabi.newpipe.extractor.stream.AudioStream
import org.schabi.newpipe.extractor.stream.AudioTrackType
import org.schabi.newpipe.extractor.stream.DeliveryMethod
import org.schabi.newpipe.extractor.stream.StreamInfo
import org.schabi.newpipe.extractor.stream.StreamInfoItem
import org.schabi.newpipe.extractor.stream.StreamType
import java.util.concurrent.ConcurrentHashMap

/** One video, as far as the player is concerned: it only ever plays its sound. */
data class Track(
    val id: String,
    val title: String,
    val artist: String,
    val durationSec: Long,
    val thumbnail: String?,
    val live: Boolean,
) {
    /** The service turns the id into an audio address when it is about to play. */
    fun toMediaItem(): MediaItem = MediaItem.Builder()
        .setMediaId(id)
        .setMediaMetadata(
            MediaMetadata.Builder()
                .setTitle(title)
                .setArtist(artist)
                .setArtworkUri(thumbnail?.let(Uri::parse))
                .setExtras(Bundle().apply {
                    putBoolean(EXTRA_LIVE, live)
                    putLong(EXTRA_DURATION, durationSec)
                })
                .build()
        )
        .build()

    companion object {
        const val EXTRA_LIVE = "live"
        const val EXTRA_DURATION = "duration"

        /** Reads back a track from a queued item (the opposite of [toMediaItem]). */
        fun fromMediaItem(item: MediaItem): Track {
            val meta = item.mediaMetadata
            return Track(
                id = item.mediaId,
                title = meta.title?.toString().orEmpty(),
                artist = meta.artist?.toString().orEmpty(),
                durationSec = meta.extras?.getLong(EXTRA_DURATION) ?: 0L,
                thumbnail = meta.artworkUri?.toString(),
                live = meta.extras?.getBoolean(EXTRA_LIVE) == true,
            )
        }
    }
}

/** Everything that talks to YouTube, through NewPipeExtractor. All calls block: run them off the main thread. */
object YouTube {
    private val service get() = ServiceList.YouTube

    class SearchPage(val tracks: List<Track>, val query: SearchQueryHandler, val next: Page?)

    /** An address ExoPlayer can play, and until when it works. */
    class Resolved(val url: String, val live: Boolean, val expiresAt: Long)

    private val resolved = ConcurrentHashMap<String, Resolved>()

    fun watchUrl(id: String) = "https://www.youtube.com/watch?v=$id"

    fun search(text: String): SearchPage {
        val query = service.searchQHFactory.fromQuery(
            text, listOf(YoutubeSearchQueryHandlerFactory.VIDEOS), ""
        )
        val info = SearchInfo.getInfo(service, query)
        return SearchPage(info.relatedItems.toTracks(), query, info.nextPage.takeIf(Page::isValid))
    }

    fun moreResults(query: SearchQueryHandler, page: Page): SearchPage {
        val more = SearchInfo.getMoreItems(service, query, page)
        return SearchPage(more.items.toTracks(), query, more.nextPage.takeIf(Page::isValid))
    }

    fun linkType(url: String): LinkType =
        runCatching { service.getLinkTypeByUrl(url) }.getOrDefault(LinkType.NONE)

    /** Loads one video and also remembers its audio address, so playback starts sooner. */
    fun track(url: String): Track {
        val info = StreamInfo.getInfo(service, url)
        remember(info.id, info)
        return Track(
            id = info.id,
            title = info.name,
            artist = info.uploaderName.orEmpty(),
            durationSec = info.duration,
            thumbnail = pickThumbnail(info.thumbnails, large = true),
            live = info.streamType.isLive(),
        )
    }

    /** Up to [limit] videos of a playlist. */
    fun playlist(url: String, limit: Int = 300): Pair<String, List<Track>> {
        val info = PlaylistInfo.getInfo(service, url)
        val tracks = info.relatedItems.toTracks().toMutableList()
        var next = info.nextPage
        while (Page.isValid(next) && tracks.size < limit) {
            val more = PlaylistInfo.getMoreItems(service, url, next)
            tracks += more.items.toTracks()
            next = more.nextPage
        }
        return info.name to tracks.take(limit)
    }

    /** Called by the player on its loading thread for each video it is about to play. */
    fun resolve(id: String): Resolved {
        resolved[id]?.let { if (it.expiresAt > System.currentTimeMillis()) return it }
        return remember(id, StreamInfo.getInfo(service, watchUrl(id)))
    }

    /** Drops a stored address, for instance after it stopped working. */
    fun forget(id: String) {
        resolved.remove(id)
    }

    private fun remember(id: String, info: StreamInfo): Resolved {
        val now = System.currentTimeMillis()
        val hls = info.hlsUrl
        val result = if (info.streamType.isLive() && !hls.isNullOrEmpty()) {
            Resolved(hls, live = true, expiresAt = now + 30 * 60_000L)
        } else {
            val audio = bestAudio(info.audioStreams)
                ?: throw IllegalStateException("YouTube returned no audio for \"${info.name}\"")
            // Addresses carry an "expire" time (seconds). Stop using them a while before.
            val expire = Uri.parse(audio.content).getQueryParameter("expire")?.toLongOrNull()
            val until = expire?.let { it * 1000 - 15 * 60_000L } ?: (now + 3 * 3600_000L)
            Resolved(audio.content, live = false, expiresAt = minOf(until, now + 5 * 3600_000L))
        }
        resolved[id] = result
        return result
    }

    /** The best-sounding plain audio file, in the video's original language when it has dubs. */
    private fun bestAudio(streams: List<AudioStream>): AudioStream? {
        val playable = streams.filter { it.isUrl && it.deliveryMethod == DeliveryMethod.PROGRESSIVE_HTTP }
        val original = playable.filter {
            it.audioTrackType == null || it.audioTrackType == AudioTrackType.ORIGINAL
        }.ifEmpty { playable }
        return original.maxByOrNull { if (it.averageBitrate > 0) it.averageBitrate else it.bitrate }
    }

    private fun List<InfoItem>.toTracks(): List<Track> = filterIsInstance<StreamInfoItem>().map {
        Track(
            id = service.streamLHFactory.getId(it.url),
            title = it.name,
            artist = it.uploaderName.orEmpty(),
            durationSec = it.duration,
            thumbnail = pickThumbnail(it.thumbnails, large = false),
            live = it.streamType.isLive(),
        )
    }

    private fun StreamType.isLive() = this == StreamType.LIVE_STREAM || this == StreamType.AUDIO_LIVE_STREAM

    private fun pickThumbnail(images: List<Image>, large: Boolean): String? {
        if (images.isEmpty()) return null
        val byWidth = images.sortedBy { it.width }
        return if (large) byWidth.last().url
        else (byWidth.firstOrNull { it.width >= 320 } ?: byWidth.last()).url
    }
}
