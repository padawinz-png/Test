package com.padawinz.bgplayer

import android.content.Context
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors

class HistoryEntry(val track: Track, val playedAt: Long)

class Playlist(val id: String, val name: String, val tracks: List<Track>)

/** What was playing when the app last stopped, so it can carry on from there. */
class Session(val tracks: List<Track>, val index: Int, val positionMs: Long)

/**
 * History, playlists, how far each video was listened to, and the last queue.
 * Kept in memory and written to one JSON file in the app's private storage.
 * Safe to call from any thread; listeners run on the main thread.
 */
object Library {
    private const val MAX_HISTORY = 300
    private const val MAX_POSITIONS = 500

    /** Shorter than this into a video counts as not started. */
    private const val MIN_RESUME_MS = 10_000L

    /** Closer than this to the end counts as finished. */
    private const val END_MARGIN_MS = 20_000L

    private lateinit var file: File
    private val lock = Any()
    private val writer = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val listeners = mutableListOf<() -> Unit>()
    private var savePending = false

    private val history = ArrayList<HistoryEntry>()
    private val playlists = ArrayList<Playlist>()
    private val positions = LinkedHashMap<String, Long>(16, 0.75f, true) // oldest first
    private var session: Session? = null

    fun init(context: Context) {
        file = File(context.filesDir, "library.json")
        if (!file.exists()) return
        runCatching { read(JSONObject(file.readText())) }
    }

    // ---- History ----

    fun history(): List<HistoryEntry> = synchronized(lock) { history.toList() }

    fun addToHistory(track: Track) = change {
        history.removeAll { it.track.id == track.id }
        history.add(0, HistoryEntry(track, System.currentTimeMillis()))
        while (history.size > MAX_HISTORY) history.removeAt(history.lastIndex)
    }

    fun removeFromHistory(id: String) = change { history.removeAll { it.track.id == id } }

    fun clearHistory() = change { history.clear() }

    // ---- Playlists ----

    fun playlists(): List<Playlist> = synchronized(lock) { playlists.toList() }

    fun playlist(id: String): Playlist? = synchronized(lock) { playlists.find { it.id == id } }

    fun createPlaylist(name: String, tracks: List<Track> = emptyList()): Playlist {
        val playlist = Playlist(UUID.randomUUID().toString(), name, tracks.distinctBy { it.id })
        change { playlists.add(playlist) }
        return playlist
    }

    fun renamePlaylist(id: String, name: String) = update(id) { Playlist(it.id, name, it.tracks) }

    fun deletePlaylist(id: String) = change { playlists.removeAll { it.id == id } }

    /** Adds the tracks that are not in the playlist yet; returns how many were added. */
    fun addToPlaylist(id: String, tracks: List<Track>): Int {
        var added = 0
        update(id) { p ->
            val new = tracks.distinctBy { it.id }.filter { t -> p.tracks.none { it.id == t.id } }
            added = new.size
            Playlist(p.id, p.name, p.tracks + new)
        }
        return added
    }

    fun setPlaylistTracks(id: String, tracks: List<Track>) = update(id) { Playlist(it.id, it.name, tracks) }

    private fun update(id: String, transform: (Playlist) -> Playlist) = change {
        val i = playlists.indexOfFirst { it.id == id }
        if (i >= 0) playlists[i] = transform(playlists[i])
    }

    // ---- Where you stopped ----

    /** Where to continue [id] from, or 0 to start at the beginning. */
    fun resumePosition(id: String): Long = synchronized(lock) { positions[id] ?: 0L }

    fun savePosition(id: String, positionMs: Long, durationMs: Long) = change {
        val finished = durationMs > 0 && positionMs > durationMs - END_MARGIN_MS
        if (positionMs < MIN_RESUME_MS || finished) {
            positions.remove(id)
        } else {
            positions[id] = positionMs
            while (positions.size > MAX_POSITIONS) positions.remove(positions.keys.first())
        }
    }

    fun session(): Session? = synchronized(lock) { session }

    fun saveSession(value: Session?) = change(notify = false) { session = value }

    // ---- Changes ----

    fun addListener(listener: () -> Unit) {
        listeners += listener
    }

    fun removeListener(listener: () -> Unit) {
        listeners -= listener
    }

    private fun change(notify: Boolean = true, block: () -> Unit) {
        synchronized(lock) {
            block()
            if (!savePending) {
                savePending = true
                writer.execute(::write)
            }
        }
        if (notify) main.post { listeners.toList().forEach { it() } }
    }

    private fun write() {
        val json = synchronized(lock) {
            savePending = false
            toJson().toString()
        }
        val tmp = File(file.path + ".tmp")
        tmp.writeText(json)
        tmp.renameTo(file)
    }

    // ---- JSON ----

    private fun toJson() = JSONObject().apply {
        put("history", JSONArray(history.map {
            JSONObject().put("track", it.track.toJson()).put("at", it.playedAt)
        }))
        put("playlists", JSONArray(playlists.map { p ->
            JSONObject().put("id", p.id).put("name", p.name)
                .put("tracks", JSONArray(p.tracks.map { it.toJson() }))
        }))
        put("positions", JSONObject().apply { positions.forEach { (k, v) -> put(k, v) } })
        session?.let { s ->
            put("session", JSONObject()
                .put("tracks", JSONArray(s.tracks.map { it.toJson() }))
                .put("index", s.index)
                .put("position", s.positionMs))
        }
    }

    private fun read(json: JSONObject) {
        json.optJSONArray("history")?.forEachObject {
            history += HistoryEntry(trackFromJson(it.getJSONObject("track")), it.getLong("at"))
        }
        json.optJSONArray("playlists")?.forEachObject { p ->
            val tracks = ArrayList<Track>()
            p.getJSONArray("tracks").forEachObject { tracks += trackFromJson(it) }
            playlists += Playlist(p.getString("id"), p.getString("name"), tracks)
        }
        json.optJSONObject("positions")?.let { o -> o.keys().forEach { positions[it] = o.getLong(it) } }
        json.optJSONObject("session")?.let { s ->
            val tracks = ArrayList<Track>()
            s.getJSONArray("tracks").forEachObject { tracks += trackFromJson(it) }
            if (tracks.isNotEmpty()) session = Session(tracks, s.getInt("index"), s.getLong("position"))
        }
    }

    private fun Track.toJson() = JSONObject()
        .put("id", id).put("title", title).put("artist", artist)
        .put("duration", durationSec).put("thumb", thumbnail ?: "").put("live", live)

    private fun trackFromJson(o: JSONObject) = Track(
        id = o.getString("id"),
        title = o.optString("title"),
        artist = o.optString("artist"),
        durationSec = o.optLong("duration"),
        thumbnail = o.optString("thumb").ifEmpty { null },
        live = o.optBoolean("live"),
    )

    private inline fun JSONArray.forEachObject(action: (JSONObject) -> Unit) {
        for (i in 0 until length()) action(getJSONObject(i))
    }
}
