package com.padawinz.bgplayer

import android.app.PendingIntent
import android.content.Intent
import android.net.Uri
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
            .build()
        player.addListener(ErrorRecovery(player))

        val openApp = PendingIntent.getActivity(
            this, 0,
            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )
        session = MediaSession.Builder(this, player)
            .setCallback(SessionCallback)
            .setSessionActivity(openApp)
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

    override fun onDestroy() {
        session?.run {
            player.release()
            release()
        }
        session = null
        super.onDestroy()
    }

    /** Gives each queued video a "ytaudio://<id>" address; [YouTubeResolver] looks it up when it plays. */
    private object SessionCallback : MediaSession.Callback {
        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: MutableList<MediaItem>,
        ): ListenableFuture<MutableList<MediaItem>> = Futures.immediateFuture(
            mediaItems.map { item ->
                val live = item.mediaMetadata.extras?.getBoolean(Track.EXTRA_LIVE) == true
                item.buildUpon()
                    .setUri(Uri.parse("$SCHEME://${item.mediaId}"))
                    .setMimeType(if (live) MimeTypes.APPLICATION_M3U8 else null)
                    .build()
            }.toMutableList()
        )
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
    }
}
