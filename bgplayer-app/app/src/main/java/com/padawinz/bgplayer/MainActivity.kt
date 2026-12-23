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
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.PopupMenu
import android.widget.SeekBar
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import androidx.lifecycle.lifecycleScope
import androidx.media3.common.C
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.recyclerview.widget.ItemTouchHelper
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import com.google.android.material.snackbar.Snackbar
import com.google.android.material.tabs.TabLayout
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

    /** What the list in the middle shows. */
    private sealed interface Screen {
        data object Search : Screen
        data object History : Screen
        data object Playlists : Screen
        data class PlaylistDetail(val id: String) : Screen
    }

    private lateinit var b: ActivityMainBinding
    private val adapter = RowAdapter(onClick = ::onRowClick, onMore = ::onRowMore)
    private var screen: Screen = Screen.Search

    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null
    private val waitingForController = mutableListOf<(MediaController) -> Unit>()

    private var search: YouTube.SearchPage? = null
    private val searchResults = mutableListOf<Track>()
    private var searched = false
    private var loadingMore = false
    private var dragging = false
    private var progressJob: Job? = null
    private var userSeeking = false

    private val libraryChanged: () -> Unit = { if (!dragging && screen != Screen.Search) refresh() }

    private val backToPlaylists = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = show(Screen.Playlists)
    }

    private val closeNowPlaying = object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() = hideNowPlaying()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityMainBinding.inflate(layoutInflater)
        setContentView(b.root)
        ViewCompat.setOnApplyWindowInsetsListener(b.root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime())
            v.updatePadding(left = bars.left, top = bars.top, right = bars.right, bottom = bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        onBackPressedDispatcher.addCallback(this, backToPlaylists)
        onBackPressedDispatcher.addCallback(this, closeNowPlaying) // added last, so it goes first

        setUpTabs()
        setUpList()
        setUpHeader()
        setUpPlayer()
        setUpNowPlaying()

        b.searchInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_SEARCH) { submit(); true } else false
        }
        b.searchLayout.setEndIconOnClickListener { submit() }

        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }

        show(Screen.Search)
        if (savedInstanceState == null) handleIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    override fun onStart() {
        super.onStart()
        Library.addListener(libraryChanged)
        refresh()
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
        Library.removeListener(libraryChanged)
        progressJob?.cancel()
        controller?.removeListener(playerListener)
        controllerFuture?.let(MediaController::releaseFuture)
        controller = null
        controllerFuture = null
        super.onStop()
    }

    // ---- Screens ----

    private fun setUpTabs() {
        listOf(R.string.tab_search, R.string.tab_history, R.string.tab_playlists).forEach {
            b.tabs.addTab(b.tabs.newTab().setText(it))
        }
        b.tabs.addOnTabSelectedListener(object : TabLayout.OnTabSelectedListener {
            override fun onTabSelected(tab: TabLayout.Tab) = show(tabScreen(tab.position))
            override fun onTabReselected(tab: TabLayout.Tab) = show(tabScreen(tab.position))
            override fun onTabUnselected(tab: TabLayout.Tab) {}
        })
    }

    private fun tabScreen(position: Int) = when (position) {
        1 -> Screen.History
        2 -> Screen.Playlists
        else -> Screen.Search
    }

    private fun show(target: Screen) {
        screen = target
        val tab = when (target) {
            Screen.Search -> 0
            Screen.History -> 1
            else -> 2
        }
        if (b.tabs.selectedTabPosition != tab) b.tabs.getTabAt(tab)?.select()

        val detail = target is Screen.PlaylistDetail
        backToPlaylists.isEnabled = detail
        b.searchLayout.isVisible = target == Screen.Search
        b.listHeader.isVisible = target != Screen.Search
        b.headerBack.isVisible = detail
        b.headerShuffle.isVisible = detail
        b.headerPlay.isVisible = detail
        b.headerNew.isVisible = target == Screen.Playlists
        b.headerMore.isVisible = detail || target == Screen.History
        refresh()
        b.results.scrollToPosition(0)
    }

    /** Fills the list for the current screen from the search results or the library. */
    private fun refresh() {
        when (val s = screen) {
            Screen.Search -> {
                adapter.setRows(searchResults.map { trackRow(it) })
                setEmpty(if (searched) getString(R.string.no_results) else getString(R.string.empty_hint))
            }
            Screen.History -> {
                b.headerTitle.setText(R.string.tab_history)
                adapter.setRows(Library.history().map { trackRow(it.track) })
                setEmpty(getString(R.string.history_empty))
            }
            Screen.Playlists -> {
                b.headerTitle.setText(R.string.tab_playlists)
                adapter.setRows(Library.playlists().map { p ->
                    Row(p.name, getString(R.string.videos_count, p.tracks.size), p.tracks.firstOrNull()?.thumbnail, playlist = p)
                })
                setEmpty(getString(R.string.playlists_empty))
            }
            is Screen.PlaylistDetail -> {
                val playlist = Library.playlist(s.id) ?: return show(Screen.Playlists)
                b.headerTitle.text = playlist.name
                adapter.setRows(playlist.tracks.map { trackRow(it) })
                setEmpty(getString(R.string.playlist_empty))
            }
        }
    }

    private fun setEmpty(text: String) {
        b.empty.text = text
        b.empty.isVisible = adapter.itemCount == 0
    }

    private fun trackRow(track: Track): Row {
        val resume = Library.resumePosition(track.id)
        val parts = listOfNotNull(
            track.artist.ifEmpty { null },
            if (track.live) getString(R.string.live) else formatTime(track.durationSec * 1000).ifEmpty { null },
            if (resume > 0) getString(R.string.resume_at, formatTime(resume)) else null,
        )
        return Row(track.title, parts.joinToString("  ·  "), track.thumbnail, track = track)
    }

    private fun onRowClick(position: Int, row: Row) {
        val playlist = row.playlist
        val track = row.track
        when {
            playlist != null -> show(Screen.PlaylistDetail(playlist.id))
            track != null && screen is Screen.PlaylistDetail ->
                playAll(adapter.rows.mapNotNull { it.track }, position)
            track != null -> playNow(track)
        }
    }

    private fun onRowMore(position: Int, row: Row, anchor: View) {
        val menu = PopupMenu(this, anchor)
        val playlist = row.playlist
        val track = row.track
        if (playlist != null) {
            menu.menu.add(R.string.play_all).setOnMenuItemClickListener { playAll(playlist.tracks); true }
            menu.menu.add(R.string.shuffle).setOnMenuItemClickListener { playAll(playlist.tracks, shuffle = true); true }
            menu.menu.add(R.string.rename).setOnMenuItemClickListener { renamePlaylist(playlist); true }
            menu.menu.add(R.string.delete).setOnMenuItemClickListener { deletePlaylist(playlist); true }
        } else if (track != null) {
            menu.menu.add(R.string.play_next).setOnMenuItemClickListener { playNext(track); true }
            menu.menu.add(R.string.add_to_queue).setOnMenuItemClickListener { addToQueue(track); true }
            menu.menu.add(R.string.add_to_playlist).setOnMenuItemClickListener { choosePlaylist(listOf(track)); true }
            when (val s = screen) {
                Screen.History -> menu.menu.add(R.string.remove_from_history).setOnMenuItemClickListener {
                    Library.removeFromHistory(track.id); true
                }
                is Screen.PlaylistDetail -> menu.menu.add(R.string.remove_from_playlist).setOnMenuItemClickListener {
                    removeFromPlaylist(s.id, position); true
                }
                else -> {}
            }
        }
        menu.show()
    }

    private fun setUpList() {
        b.results.layoutManager = LinearLayoutManager(this)
        b.results.adapter = adapter
        b.results.addOnScrollListener(object : RecyclerView.OnScrollListener() {
            override fun onScrolled(rv: RecyclerView, dx: Int, dy: Int) {
                val lm = rv.layoutManager as LinearLayoutManager
                if (screen == Screen.Search && dy > 0 && lm.findLastVisibleItemPosition() >= adapter.itemCount - 5) {
                    loadMore()
                }
            }
        })

        // In a playlist: hold and drag to reorder, swipe sideways to remove.
        ItemTouchHelper(object : ItemTouchHelper.Callback() {
            override fun getMovementFlags(rv: RecyclerView, holder: RecyclerView.ViewHolder) =
                if (screen is Screen.PlaylistDetail) {
                    makeMovementFlags(ItemTouchHelper.UP or ItemTouchHelper.DOWN, ItemTouchHelper.START or ItemTouchHelper.END)
                } else 0

            override fun onMove(rv: RecyclerView, from: RecyclerView.ViewHolder, to: RecyclerView.ViewHolder): Boolean {
                dragging = true
                adapter.move(from.bindingAdapterPosition, to.bindingAdapterPosition)
                return true
            }

            override fun clearView(rv: RecyclerView, holder: RecyclerView.ViewHolder) {
                super.clearView(rv, holder)
                val s = screen
                if (dragging && s is Screen.PlaylistDetail) {
                    dragging = false
                    Library.setPlaylistTracks(s.id, adapter.rows.mapNotNull { it.track })
                }
                dragging = false
            }

            override fun onSwiped(holder: RecyclerView.ViewHolder, direction: Int) {
                val s = screen as? Screen.PlaylistDetail ?: return
                removeFromPlaylist(s.id, holder.bindingAdapterPosition)
            }
        }).attachToRecyclerView(b.results)
    }

    private fun setUpHeader() {
        b.headerBack.setOnClickListener { show(Screen.Playlists) }
        b.headerNew.setOnClickListener {
            askName(R.string.new_playlist, "", R.string.create) { name ->
                show(Screen.PlaylistDetail(Library.createPlaylist(name).id))
            }
        }
        b.headerPlay.setOnClickListener { currentPlaylist()?.let { playAll(it.tracks) } }
        b.headerShuffle.setOnClickListener { currentPlaylist()?.let { playAll(it.tracks, shuffle = true) } }
        b.headerMore.setOnClickListener { anchor ->
            val menu = PopupMenu(this, anchor)
            val playlist = currentPlaylist()
            if (playlist != null) {
                menu.menu.add(R.string.rename).setOnMenuItemClickListener { renamePlaylist(playlist); true }
                menu.menu.add(R.string.delete).setOnMenuItemClickListener { deletePlaylist(playlist); true }
            } else {
                menu.menu.add(R.string.clear_history).setOnMenuItemClickListener {
                    MaterialAlertDialogBuilder(this)
                        .setMessage(R.string.clear_history_confirm)
                        .setPositiveButton(R.string.clear_history) { _, _ -> Library.clearHistory() }
                        .setNegativeButton(R.string.cancel, null)
                        .show()
                    true
                }
            }
            menu.show()
        }
    }

    private fun currentPlaylist(): Playlist? = (screen as? Screen.PlaylistDetail)?.let { Library.playlist(it.id) }

    // ---- Playlists ----

    /** Lets the user pick a playlist (or make a new one) for [tracks]. */
    private fun choosePlaylist(tracks: List<Track>) {
        val playlists = Library.playlists()
        val names = (playlists.map { it.name } + getString(R.string.new_playlist_item)).toTypedArray()
        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.add_to_playlist)
            .setItems(names) { _, i ->
                if (i == playlists.size) {
                    askName(R.string.new_playlist, "", R.string.create) { name ->
                        Library.createPlaylist(name, tracks)
                        snack(getString(R.string.added_to_playlist, name))
                    }
                } else {
                    val p = playlists[i]
                    val added = Library.addToPlaylist(p.id, tracks)
                    snack(getString(if (added > 0) R.string.added_to_playlist else R.string.already_in_playlist, p.name))
                }
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun removeFromPlaylist(playlistId: String, position: Int) {
        val playlist = Library.playlist(playlistId) ?: return
        val track = playlist.tracks.getOrNull(position) ?: return refresh()
        Library.setPlaylistTracks(playlistId, playlist.tracks.filterIndexed { i, _ -> i != position })
        Snackbar.make(b.root, getString(R.string.removed, track.title), Snackbar.LENGTH_LONG)
            .setAnchorView(if (b.player.isVisible) b.player else null)
            .setAction(R.string.undo) {
                Library.playlist(playlistId)?.let { now ->
                    val restored = now.tracks.toMutableList()
                    restored.add(position.coerceAtMost(restored.size), track)
                    Library.setPlaylistTracks(playlistId, restored)
                }
            }
            .show()
    }

    private fun renamePlaylist(playlist: Playlist) =
        askName(R.string.rename, playlist.name, R.string.save) { Library.renamePlaylist(playlist.id, it) }

    private fun deletePlaylist(playlist: Playlist) {
        MaterialAlertDialogBuilder(this)
            .setMessage(getString(R.string.delete_playlist_confirm, playlist.name))
            .setPositiveButton(R.string.delete) { _, _ ->
                Library.deletePlaylist(playlist.id)
                if (screen is Screen.PlaylistDetail) show(Screen.Playlists)
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun askName(title: Int, current: String, confirm: Int, onName: (String) -> Unit) {
        val input = EditText(this).apply {
            setText(current)
            setSelection(current.length)
            hint = getString(R.string.playlist_name)
            isSingleLine = true
        }
        val box = FrameLayout(this).apply {
            val pad = (20 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad / 2, pad, 0)
            addView(input)
        }
        MaterialAlertDialogBuilder(this)
            .setTitle(title)
            .setView(box)
            .setPositiveButton(confirm) { _, _ ->
                input.text.toString().trim().takeIf { it.isNotEmpty() }?.let(onName)
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
        input.requestFocus()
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
        searched = true
        searchResults.clear()
        searchResults += page.tracks
        show(Screen.Search)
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
                    searchResults += page.tracks
                    if (screen == Screen.Search) adapter.addRows(page.tracks.map { trackRow(it) })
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
        show(Screen.Search)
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
                searchResults.clear()
                searchResults += tracks
                search = null
                show(Screen.Search)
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

    /**
     * Plays [track] right away, continuing where it was left last time;
     * whatever was queued after the current video stays queued.
     */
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

    private fun playNext(track: Track) = withController { c ->
        if (c.mediaItemCount == 0) return@withController playNow(track)
        c.addMediaItem(c.currentMediaItemIndex + 1, track.toMediaItem())
        snack(getString(R.string.playing_next, track.title))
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

    private fun playAll(tracks: List<Track>, start: Int = 0, shuffle: Boolean = false) = withController { c ->
        if (tracks.isEmpty()) return@withController
        val first = if (shuffle) tracks.indices.random() else start.coerceIn(tracks.indices)
        c.shuffleModeEnabled = shuffle
        c.setMediaItems(tracks.map(Track::toMediaItem), first, C.TIME_UNSET)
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
            .setNegativeButton(R.string.save_queue) { _, _ ->
                val tracks = List(c.mediaItemCount) { Track.fromMediaItem(c.getMediaItemAt(it)) }
                choosePlaylist(tracks)
            }
            .setPositiveButton(R.string.close, null)
            .show()
    }

    // ---- Mini player ----

    private fun setUpPlayer() {
        b.playPause.setOnClickListener { togglePlay() }
        b.next.setOnClickListener { controller?.seekToNextMediaItem() }
        b.previous.setOnClickListener { controller?.seekToPrevious() }
        b.queueButton.setOnClickListener { showQueue() }
        b.playerInfo.setOnClickListener { showNowPlaying() }
        b.player.setOnClickListener { showNowPlaying() }
        b.seek.setOnSeekBarChangeListener(SeekListener(b.position))
    }

    private inner class SeekListener(private val positionView: android.widget.TextView) :
        SeekBar.OnSeekBarChangeListener {
        override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
            if (fromUser) positionView.text = formatTime(progress.toLong()).ifEmpty { "0:00" }
        }
        override fun onStartTrackingTouch(bar: SeekBar) { userSeeking = true }
        override fun onStopTrackingTouch(bar: SeekBar) {
            userSeeking = false
            controller?.seekTo(bar.progress.toLong())
        }
    }

    private fun togglePlay() {
        controller?.let { c ->
            if (c.playbackState == Player.STATE_ENDED) c.seekToDefaultPosition()
            if (c.playbackState == Player.STATE_IDLE) c.prepare()
            if (c.isPlaying) c.pause() else c.play()
        }
    }

    /** Jumps [deltaMs] forward (or back, if negative) in the current video. */
    private fun skipBy(deltaMs: Long) {
        val c = controller ?: return
        if (c.currentMediaItem == null) return
        val duration = c.duration.takeIf { it > 0 }
        var target = (c.currentPosition + deltaMs).coerceAtLeast(0)
        if (duration != null) target = target.coerceAtMost(duration - 1_000).coerceAtLeast(0)
        c.seekTo(target)
        updateProgress()
    }

    // ---- Full-screen player ----

    private fun setUpNowPlaying() {
        val np = b.nowPlaying
        np.root.isVisible = false
        np.close.setOnClickListener { hideNowPlaying() }
        np.playPause.setOnClickListener { togglePlay() }
        np.previous.setOnClickListener { controller?.seekToPrevious() }
        np.next.setOnClickListener { controller?.seekToNextMediaItem() }
        np.back10.setOnClickListener { skipBy(-10_000) }
        np.forward10.setOnClickListener { skipBy(10_000) }
        np.queue.setOnClickListener { showQueue() }
        np.shuffle.setOnClickListener { controller?.let { it.shuffleModeEnabled = !it.shuffleModeEnabled } }
        np.repeat.setOnClickListener {
            controller?.let {
                it.repeatMode = when (it.repeatMode) {
                    Player.REPEAT_MODE_OFF -> Player.REPEAT_MODE_ALL
                    Player.REPEAT_MODE_ALL -> Player.REPEAT_MODE_ONE
                    else -> Player.REPEAT_MODE_OFF
                }
            }
        }
        np.more.setOnClickListener { anchor ->
            val item = controller?.currentMediaItem ?: return@setOnClickListener
            val menu = PopupMenu(this, anchor)
            menu.menu.add(R.string.add_to_playlist).setOnMenuItemClickListener {
                choosePlaylist(listOf(Track.fromMediaItem(item))); true
            }
            menu.menu.add(R.string.show_queue).setOnMenuItemClickListener { showQueue(); true }
            menu.show()
        }
        np.seek.setOnSeekBarChangeListener(SeekListener(np.position))
        // Artwork is 16:9, as wide as the screen allows but never taller than ~40% of it.
        np.art.addOnLayoutChangeListener { v, _, _, _, _, _, _, _, _ ->
            val maxHeight = (resources.displayMetrics.heightPixels * 0.4).toInt()
            val height = minOf(v.width * 9 / 16, maxHeight)
            if (height > 0 && v.layoutParams.height != height) {
                v.post { v.layoutParams = v.layoutParams.apply { this.height = height } }
            }
        }
    }

    private fun showNowPlaying() {
        val view = b.nowPlaying.root
        if (view.isVisible || controller?.currentMediaItem == null) return
        closeNowPlaying.isEnabled = true
        view.isVisible = true
        view.translationY = b.root.height.toFloat()
        view.animate().translationY(0f).setDuration(250).start()
        updatePlayer()
    }

    private fun hideNowPlaying() {
        val view = b.nowPlaying.root
        closeNowPlaying.isEnabled = false
        if (!view.isVisible) return
        view.animate().translationY(b.root.height.toFloat()).setDuration(200)
            .withEndAction { view.isVisible = false }
            .start()
    }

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
        if (item == null && b.nowPlaying.root.isVisible) hideNowPlaying()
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

        val np = b.nowPlaying
        if (np.root.isVisible) {
            np.title.text = meta.title
            np.artist.text = meta.artist
            if (np.art.tag != meta.artworkUri) {
                np.art.tag = meta.artworkUri
                np.art.load(meta.artworkUri) { crossfade(true) }
            }
            np.playPause.setImageResource(if (c.isPlaying) R.drawable.ic_pause else R.drawable.ic_play)
            np.playPause.contentDescription = getString(if (c.isPlaying) R.string.pause else R.string.play)
            np.buffering.isVisible = c.playbackState == Player.STATE_BUFFERING
            np.next.isEnabled = c.hasNextMediaItem()
            np.next.alpha = if (c.hasNextMediaItem()) 1f else 0.35f
            val on = ContextCompat.getColor(this, R.color.toggle_on)
            val off = ContextCompat.getColor(this, R.color.toggle_off)
            np.shuffle.setColorFilter(if (c.shuffleModeEnabled) on else off)
            np.repeat.setColorFilter(if (c.repeatMode == Player.REPEAT_MODE_OFF) off else on)
            np.repeat.setImageResource(
                if (c.repeatMode == Player.REPEAT_MODE_ONE) R.drawable.ic_repeat_one else R.drawable.ic_repeat
            )
            np.repeat.contentDescription = getString(
                when (c.repeatMode) {
                    Player.REPEAT_MODE_ALL -> R.string.repeat_all
                    Player.REPEAT_MODE_ONE -> R.string.repeat_one
                    else -> R.string.repeat_off
                }
            )
        }
        updateProgress()
    }

    private fun updateProgress() {
        val c = controller ?: return
        val item = c.currentMediaItem ?: return
        if (userSeeking) return
        // Before the audio has loaded (e.g. right after the app reopens) the length is
        // unknown; use the one from search so the bar shows where playback will continue.
        val duration = c.duration.takeIf { it > 0 }
            ?: (Track.fromMediaItem(item).durationSec * 1000).takeIf { it > 0 }
            ?: 0L
        val live = c.isCurrentMediaItemLive || item.mediaMetadata.extras?.getBoolean(Track.EXTRA_LIVE) == true
        val known = !live && duration > 0
        val np = b.nowPlaying
        np.back10.isEnabled = !live
        np.forward10.isEnabled = known
        np.back10.alpha = if (live) 0.35f else 1f
        np.forward10.alpha = if (known) 1f else 0.35f
        listOf(
            Triple(b.seek, b.position, b.duration),
            Triple(np.seek, np.position, np.duration),
        ).forEach { (seek, position, total) ->
            seek.isEnabled = known
            seek.max = if (known) duration.toInt() else 1
            seek.progress = if (known) c.currentPosition.toInt() else 0
            seek.secondaryProgress = if (known) c.bufferedPosition.toInt() else 0
            position.text = formatTime(c.currentPosition).ifEmpty { "0:00" }
            total.text = if (live) getString(R.string.live) else formatTime(duration)
        }
    }

    private fun snack(message: String) {
        Snackbar.make(b.root, message, Snackbar.LENGTH_LONG)
            .setAnchorView(if (b.player.isVisible && !b.nowPlaying.root.isVisible) b.player else null)
            .show()
    }
}
