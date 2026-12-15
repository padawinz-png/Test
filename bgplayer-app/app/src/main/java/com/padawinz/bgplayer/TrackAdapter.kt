package com.padawinz.bgplayer

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.padawinz.bgplayer.databinding.ItemTrackBinding

class TrackAdapter(
    private val onPlay: (Track) -> Unit,
    private val onAdd: (Track) -> Unit,
) : RecyclerView.Adapter<TrackAdapter.Holder>() {

    private val tracks = mutableListOf<Track>()

    fun setTracks(list: List<Track>) {
        tracks.clear()
        tracks += list
        notifyDataSetChanged()
    }

    fun addTracks(list: List<Track>) {
        val start = tracks.size
        tracks += list
        notifyItemRangeInserted(start, list.size)
    }

    override fun getItemCount() = tracks.size

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        Holder(ItemTrackBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val track = tracks[position]
        with(holder.binding) {
            title.text = track.title
            subtitle.text = listOf(
                track.artist,
                if (track.live) root.context.getString(R.string.live) else formatTime(track.durationSec * 1000),
            ).filter { it.isNotEmpty() }.joinToString("  ·  ")
            thumb.load(track.thumbnail) { crossfade(true) }
            root.setOnClickListener { onPlay(track) }
            add.setOnClickListener { onAdd(track) }
        }
    }

    class Holder(val binding: ItemTrackBinding) : RecyclerView.ViewHolder(binding.root)
}

fun formatTime(ms: Long): String {
    if (ms <= 0) return ""
    val s = ms / 1000
    val h = s / 3600
    return if (h > 0) "%d:%02d:%02d".format(h, s / 60 % 60, s % 60) else "%d:%02d".format(s / 60, s % 60)
}
