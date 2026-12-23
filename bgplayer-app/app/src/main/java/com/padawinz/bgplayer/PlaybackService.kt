package com.padawinz.bgplayer

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.datasource.ResolvingDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.CommandButton
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import org.schabi.newpipe.extractor.services.youtube.YoutubeParsingHelper
import java.util.concurrent.atomic.AtomicLong

/**
 * Plays the audio. Because this is a media session service, Android keeps it alive
 * with the screen locked or the app closed, and shows controls on the lock screen,
 * in the notification shade, on headphones and in the car.
 */
@OptIn(UnstableApi::class)
class PlaybackService : MediaSessionService() {

    private var session: MediaSession? = null
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var progress: ProgressKeeper

    override fun onCreate() {
        super.onCreate()

        val http = DefaultHttpDataSource.Factory()
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(15_000)
            .setReadTimeoutMs(30_000)
        val dataSources = ResolvingDataSource.Factory(http, YouTubeResolver())

        val player = ExoPlayer.Builder(this)
            .setMediaSourceFactory(DefaultMediaSourceFactory(dataSources))
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(C.USAGE_MEDIA)
                    .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                    .build(),
                /* handleAudioFocus = */ true, // pause for calls and other apps
            )
            .setHandleAudioBecomingNoisy(true) // pause when headphones are unplugged
            .setWakeMode(C.WAKE_MODE_NETWORK) // keep CPU and Wi-Fi awake while the screen is off
            .setSeekBackIncrementMs(10_000)
            .setSeekForwardIncrementMs(10_000)
            .build()
        player.addListener(ErrorRecovery(player))
        progress = ProgressKeeper(player)
        player.addListener(progress)

        // Bring back the queue from last time, paused where it stopped. Nothing is loaded
        // until the user presses play.
        Library.session()?.let { last ->
            player.setMediaItems(
                last.tracks.map { playable(it.toMediaItem()) },
                last.index.coerceIn(0, last.tracks.lastIndex),
                last.positionMs,
            )
        }

        val openApp = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        session = MediaSession.Builder(this, player)
            .setCallback(SessionCallback)
            // Extra "back 10 s" and "forward 10 s" buttons in the notification and on the lock
            // screen, next to the usual previous / play / next.
            .setMediaButtonPreferences(
                listOf(
                    CommandButton.Builder(CommandButton.ICON_SKIP_BACK_10)
                        .setPlayerCommand(Player.COMMAND_SEEK_BACK)
                        .setDisplayName(getString(R.string.back_10))
                        .setSlots(CommandButton.SLOT_OVERFLOW)
                        .build(),
                    CommandButton.Builder(CommandButton.ICON_SKIP_FORWARD_10)
                        .setPlayerCommand(Player.COMMAND_SEEK_FORWARD)
                        .setDisplayName(getString(R.string.forward_10))
                        .setSlots(CommandButton.SLOT_OVERFLOW)
                        .build(),
                )
            )
            .setSessionActivity(openApp)
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        session?.player?.let(progress::save)
        session?.run {
            player.release()
            release()
        }
        session = null
        super.onDestroy()
    }

    private object SessionCallback : MediaSession.Callback {
        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>,
        ): ListenableFuture<MutableList<MediaItem>> =
            Futures.immediateFuture(mediaItems.map(::playable).toMutableList())

        // Pressing play on headphones or in the car after the app was closed: continue
        // with the last queue, where it stopped.
        override fun onPlaybackResumption(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> = resumption()

        override fun onPlaybackResumption(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            isForPlayback: Boolean,
        ): ListenableFuture<MediaSession.MediaItemsWithStartPosition> = resumption()

        private fun resumption(): ListenableFuture<MediaSession.MediaItemsWithStartPosition> {
            val last = Library.session()
                ?: return Futures.immediateFailedFuture(IllegalStateException("Nothing played yet"))
            return Futures.immediateFuture(
                MediaSession.MediaItemsWithStartPosition(
                    last.tracks.map { playable(it.toMediaItem()) },
                    last.index.coerceIn(0, last.tracks.lastIndex),
                    last.positionMs,
                )
            )
        }
    }

    /**
     * Remembers how far each video was listened to, and the whole queue, so playback can
     * continue from the same place later. Saves every few seconds while playing (in case
     * Android ends the app), and whenever playback pauses or moves to another video.
     */
    private inner class ProgressKeeper(private val player: ExoPlayer) : Player.Listener {
        private var currentId: String? = null
        private var lastDuration = 0L
        private var lastHistoryId: String? = null

        private val tick = object : Runnable {
            override fun run() {
                save(player)
                if (player.isPlaying) handler.postDelayed(this, 5_000)
            }
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            handler.removeCallbacks(tick)
            if (isPlaying) {
                val item = player.currentMediaItem
                if (item != null && item.mediaId != lastHistoryId) {
                    lastHistoryId = item.mediaId
                    Library.addToHistory(Track.fromMediaItem(item))
                }
                handler.postDelayed(tick, 5_000)
            } else {
                save(player)
            }
        }

        // Leaving a video: remember exactly where, or that it was finished.
        override fun onPositionDiscontinuity(
            oldPosition: Player.PositionInfo,
            newPosition: Player.PositionInfo,
            reason: Int,
        ) {
            val leftId = oldPosition.mediaItem?.mediaId ?: return
            if (leftId == newPosition.mediaItem?.mediaId) return
            if (reason == Player.DISCONTINUITY_REASON_AUTO_TRANSITION) {
                Library.savePosition(leftId, Long.MAX_VALUE, 1) // played to the end
            } else {
                val duration = if (leftId == currentId) lastDuration else 0L
                Library.savePosition(leftId, oldPosition.positionMs, duration)
            }
        }

        // Arriving at a video: continue where it was left last time.
        override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
            currentId = mediaItem?.mediaId
            lastDuration = 0
            if (mediaItem == null) return
            val resumeAt = Library.resumePosition(mediaItem.mediaId)
            if (resumeAt > 0 && player.currentPosition < 2_000) {
                player.seekTo(resumeAt)
            }
            if (player.isPlaying) {
                lastHistoryId = mediaItem.mediaId
                Library.addToHistory(Track.fromMediaItem(mediaItem))
            }
            save(player)
        }

        override fun onPlaybackStateChanged(state: Int) {
            if (state == Player.STATE_ENDED) {
                player.currentMediaItem?.let { Library.savePosition(it.mediaId, Long.MAX_VALUE, 1) }
                Library.saveSession(null)
            }
        }

        fun save(player: Player) {
            val item = player.currentMediaItem
            if (item == null) {
                Library.saveSession(null)
                return
            }
            if (player.playbackState == Player.STATE_ENDED) return
            currentId = item.mediaId
            val live = item.mediaMetadata.extras?.getBoolean(Track.EXTRA_LIVE) == true
            if (!live && player.duration > 0) {
                lastDuration = player.duration
                Library.savePosition(item.mediaId, player.currentPosition, lastDuration)
            }
            Library.saveSession(
                Session(
                    tracks = List(player.mediaItemCount) { Track.fromMediaItem(player.getMediaItemAt(it)) },
                    index = player.currentMediaItemIndex,
                    positionMs = if (live) 0 else player.currentPosition,
                )
            )
        }
    }

    /**
     * Turns "ytaudio://<id>" into the real audio address just before it is loaded, so long
     * queues never hold addresses that have expired. Runs on ExoPlayer's loading thread.
     */
    private class YouTubeResolver : ResolvingDataSource.Resolver {
        private val requestNumber = AtomicLong()

        override fun resolveDataSpec(dataSpec: DataSpec): DataSpec {
            if (dataSpec.uri.scheme != SCHEME) return dataSpec
            val id = dataSpec.uri.host ?: return dataSpec
            val stream = YouTube.resolve(id)
            if (stream.live) {
                return dataSpec.buildUpon()
                    .setUri(stream.url)
                    .setHttpRequestHeaders(mapOf("User-Agent" to NetDownloader.USER_AGENT))
                    .build()
            }
            // Ask for the file the way YouTube's own apps do (as the NewPipe app does too).
            val url = stream.url
            val headers = mutableMapOf(
                "User-Agent" to if (YoutubeParsingHelper.isVisionOsStreamingUrl(url)) {
                    YoutubeParsingHelper.getVisionOsUserAgent(null)
                } else {
                    NetDownloader.USER_AGENT
                },
            )
            if (YoutubeParsingHelper.isWebStreamingUrl(url)) {
                headers["Origin"] = "https://www.youtube.com"
                headers["Referer"] = "https://www.youtube.com"
            }
            return dataSpec.buildUpon()
                .setUri("$url&rn=${requestNumber.getAndIncrement()}")
                .setHttpMethod(DataSpec.HTTP_METHOD_POST)
                .setHttpBody(byteArrayOf(0x78, 0))
                .setHttpRequestHeaders(headers)
                .build()
        }
    }

    /** If a video fails, fetch a fresh address and try once more; if it fails again, skip it. */
    private inner class ErrorRecovery(private val player: ExoPlayer) : Player.Listener {
        private var retried: String? = null

        override fun onIsPlayingChanged(isPlaying: Boolean) {
            if (isPlaying) retried = null
        }

        override fun onPlayerError(error: PlaybackException) {
            val item = player.currentMediaItem ?: return
            YouTube.forget(item.mediaId)
            if (retried != item.mediaId) {
                retried = item.mediaId
                player.prepare()
                player.play()
                return
            }
            Toast.makeText(
                this@PlaybackService,
                getString(R.string.skipped, item.mediaMetadata.title),
                Toast.LENGTH_LONG,
            ).show()
            if (player.hasNextMediaItem()) {
                player.seekToNextMediaItem()
                player.prepare()
                player.play()
            }
        }
    }

    companion object {
        const val SCHEME = "ytaudio"

        /** Gives a queued video a "ytaudio://<id>" address; [YouTubeResolver] looks it up when it plays. */
        fun playable(item: MediaItem): MediaItem {
            val live = item.mediaMetadata.extras?.getBoolean(Track.EXTRA_LIVE) == true
            return item.buildUpon()
                .setUri(Uri.parse("$SCHEME://${item.mediaId}"))
                .setMimeType(if (live) MimeTypes.APPLICATION_M3U8 else null)
                .build()
        }
    }
}
