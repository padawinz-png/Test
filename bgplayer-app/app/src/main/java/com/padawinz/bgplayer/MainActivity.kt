package com.padawinz.bgplayer

import android.Manifest
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.SeekBar
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.lifecycle.lifecycleScope
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.snackbar.Snackbar
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import com.padawinz.bgplayer.databinding.ActivityMainBinding
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.schabi.newpipe.extractor.StreamingService.LinkType
import org.schabi.newpipe.extractor.exceptions.ReCaptchaException
import java.io.IOException

class MainActivity : AppCompatActivity() {

    private lateinit var b: ActivityMainBinding
    private val adapter = TrackAdapter(onPlay = ::playNow, onAdd = ::addToQueue)

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null
    private val waitingForController = mutableListOf<(MediaController) -> Unit>()

    private var search: YouTube.SearchPage? = null
    private var loadingMore = false
    private var progressJob: Job? = null
    private var userSeeking = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityMainBinding.inflate(layoutInflater)
        setContentView(b.root)
        ViewCompat.setOnApplyWindowInsetsListener(b.root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.updatePadding(left = bars.left, top = bars.top, right = bars.right, bottom = bars.bottom)
            WindowInsetsCompat.CONSUMED
        }

        b.results.layoutManager = LinearLayoutManager(this)
        b.results.adapter = adapter
        b.results.addOnScrollListener(object : RecyclerView.OnScrollListener() {
            override fun onScrolled(rv: RecyclerView, dx: Int, dy: Int) {
                val lm = rv.layoutManager as LinearLayoutManager
                if (dy > 0 && lm.findLastVisibleItemPosition() >= adapter.itemCount - 5) loadMore()
            }
        })

        b.searchInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) { submit(); true } else false
        }
        b.searchLayout.setEndIconOnClickListener { submit() }

        b.playPause.setOnClickListener {
            controller?.let { c ->
                if (c.playbackState == Player.STATE_ENDED) c.seekToDefaultPosition()
                if (c.playbackState == Player.STATE_IDLE) c.prepare()
                if (c.isPlaying) c.pause() else c.play()
            }
        }
        b.next.setOnClickListener { controller?.seekToNextMediaItem() }
        b.previous.setOnClickListener { controller?.seekToPrevious() }
        b.queueButton.setOnClickListener { showQueue() }
        b.seek.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                if (fromUser) b.position.text = formatTime(progress.toLong()).ifEmpty { "0:00" }
            }
            override fun onStartTrackingTouch(bar: SeekBar) { userSeeking = true }
            override fun onStopTrackingTouch(bar: SeekBar) {
                userSeeking = false
                controller?.seekTo(bar.progress.toLong())
            }
        })

        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }

        if (savedInstanceState == null) handleIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    override fun onStart() {
        super.onStart()
        val token = SessionToken(this, ComponentName(this, PlaybackService::class.java))
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        future.addListener({
            val c = runCatching { future.get() }.getOrNull() ?: return@addListener
            controller = c
            c.addListener(playerListener)
            waitingForController.forEach { it(c) }
            waitingForController.clear()
            updatePlayer()
        }, MoreExecutors.directExecutor())
        progressJob = lifecycleScope.launch {
            while (isActive) {
                updateProgress()
                delay(500)
            }
        }
    }

    override fun onStop() {
        progressJob?.cancel()
        controller?.removeListener(playerListener)
        controllerFuture?.let(MediaController::releaseFuture)
        controller = null
        controllerFuture = null
        super.onStop()
    }

    // ---- Search and links ----

    private fun submit() {
        val text = b.searchInput.text?.toString()?.trim().orEmpty()
        if (text.isEmpty()) return
        (getSystemService(INPUT_METHOD_SERVICE) as InputMethodManager)
            .hideSoftInputFromWindow(b.searchInput.windowToken, 0)
        b.searchInput.clearFocus()
        if (text.startsWith("http") || text.contains("youtu")) openLink(text) else runSearch(text)
    }

    private fun runSearch(text: String) = load {
        val page = withContext(Dispatchers.IO) { YouTube.search(text) }
        search = page
        adapter.setTracks(page.tracks)
        b.results.scrollToPosition(0)
        b.empty.isVisible = page.tracks.isEmpty()
        b.empty.setText(R.string.no_results)
    }

    private fun loadMore() {
        val current = search ?: return
        val next = current.next ?: return
        if (loadingMore) return
        loadingMore = true
        lifecycleScope.launch {
            try {
                val page = withContext(Dispatchers.IO) { YouTube.moreResults(current.query, next) }
                if (search === current) {
                    search = page
                    adapter.addTracks(page.tracks)
                }
            } catch (e: Exception) {
                // Not worth interrupting the user for; scrolling again retries.
            } finally {
                loadingMore = false
            }
        }
    }

    private fun handleIntent(intent: Intent?) {
        val text = when (intent?.action) {
            Intent.ACTION_SEND -> intent.getStringExtra(Intent.EXTRA_TEXT)
            Intent.ACTION_VIEW -> intent.dataString
            else -> null
        } ?: return
        val url = Regex("https?://\\S+").find(text)?.value ?: return
        b.searchInput.setText(url)
        openLink(url)
    }

    private fun openLink(url: String) = load {
        when (withContext(Dispatchers.IO) { YouTube.linkType(url) }) {
            LinkType.STREAM -> playNow(withContext(Dispatchers.IO) { YouTube.track(url) })
            LinkType.PLAYLIST -> {
                val (name, tracks) = withContext(Dispatchers.IO) { YouTube.playlist(url) }
                if (tracks.isEmpty()) throw IOException(getString(R.string.empty_playlist))
                playAll(tracks)
                adapter.setTracks(tracks)
                search = null
                b.empty.isVisible = false
                snack(getString(R.string.playing_playlist, name, tracks.size))
            }
            else -> snack(getString(R.string.not_a_video))
        }
    }

    /** Runs [block] with the spinner showing, and reports failures. */
    private fun load(block: suspend () -> Unit) {
        lifecycleScope.launch {
            b.loading.isVisible = true
            try {
                block()
            } catch (e: ReCaptchaException) {
                snack(getString(R.string.error_captcha))
            } catch (e: Exception) {
                snack(getString(R.string.error_generic, e.message ?: e.javaClass.simpleName))
            } finally {
                b.loading.isVisible = false
            }
        }
    }

    // ---- Queue ----

    private fun withController(action: (MediaController) -> Unit) {
        controller?.let(action) ?: waitingForController.add(action)
    }

    /** Plays [track] right away; whatever was queued after the current video stays queued. */
    private fun playNow(track: Track) = withController { c ->
        val item = track.toMediaItem()
        if (c.mediaItemCount == 0) {
            c.setMediaItem(item)
        } else {
            val index = c.currentMediaItemIndex + 1
            c.addMediaItem(index, item)
            c.seekToDefaultPosition(index)
        }
        c.prepare()
        c.play()
    }

    private fun addToQueue(track: Track) = withController { c ->
        val wasEmpty = c.mediaItemCount == 0
        c.addMediaItem(track.toMediaItem())
        if (wasEmpty) {
            c.prepare()
            c.play()
        } else {
            snack(getString(R.string.added, track.title))
        }
    }

    private fun playAll(tracks: List<Track>) = withController { c ->
        c.setMediaItems(tracks.map(Track::toMediaItem))
        c.prepare()
        c.play()
    }

    private fun showQueue() {
        val c = controller ?: return
        if (c.mediaItemCount == 0) {
            snack(getString(R.string.queue_empty))
            return
        }
        val current = c.currentMediaItemIndex
        val titles = Array(c.mediaItemCount) { i ->
            val title = c.getMediaItemAt(i).mediaMetadata.title ?: "?"
            if (i == current) "▶  $title" else "${i + 1}.  $title"
        }
        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.queue)
            .setItems(titles) { _, i ->
                c.seekToDefaultPosition(i)
                if (c.playbackState == Player.STATE_IDLE) c.prepare()
                c.play()
            }
            .setNeutralButton(R.string.clear_queue) { _, _ -> c.clearMediaItems() }
            .setPositiveButton(R.string.close, null)
            .show()
    }

    // ---- Mini player ----

    private val playerListener = object : Player.Listener {
        override fun onEvents(player: Player, events: Player.Events) = updatePlayer()

        override fun onPlayerError(error: PlaybackException) {
            snack(getString(R.string.error_playback, error.cause?.message ?: error.errorCodeName))
        }
    }

    private fun updatePlayer() {
        val c = controller
        val item = c?.currentMediaItem
        b.player.isVisible = item != null
        if (c == null || item == null) return
        val meta = item.mediaMetadata
        b.playerTitle.text = meta.title
        b.playerArtist.text = meta.artist
        if (b.playerThumb.tag != meta.artworkUri) {
            b.playerThumb.tag = meta.artworkUri
            b.playerThumb.load(meta.artworkUri)
        }
        b.playPause.setImageResource(if (c.isPlaying) R.drawable.ic_pause else R.drawable.ic_play)
        b.playPause.contentDescription = getString(if (c.isPlaying) R.string.pause else R.string.play)
        b.buffering.isVisible = c.playbackState == Player.STATE_BUFFERING
        b.next.isEnabled = c.hasNextMediaItem()
        b.next.alpha = if (c.hasNextMediaItem()) 1f else 0.35f
        updateProgress()
    }

    private fun updateProgress() {
        val c = controller ?: return
        if (c.currentMediaItem == null || userSeeking) return
        val duration = c.duration
        val live = c.isCurrentMediaItemLive || duration <= 0
        b.seek.isEnabled = !live
        b.seek.max = if (live) 1 else duration.toInt()
        b.seek.progress = if (live) 0 else c.currentPosition.toInt()
        b.seek.secondaryProgress = if (live) 0 else c.bufferedPosition.toInt()
        b.position.text = formatTime(c.currentPosition).ifEmpty { "0:00" }
        b.duration.text = if (live) getString(R.string.live) else formatTime(duration)
    }

    private fun snack(message: String) {
        Snackbar.make(b.root, message, Snackbar.LENGTH_LONG)
            .setAnchorView(if (b.player.isVisible) b.player else null)
            .show()
    }
}
