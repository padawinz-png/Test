package com.padawinz.bgplayer

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.padawinz.bgplayer.databinding.ItemTrackBinding
import java.util.Collections

/** One line in a list: a video, or a playlist. */
class Row(
    val title: String,
    val subtitle: String,
    val thumbnail: String?,
    val track: Track? = null,
    val playlist: Playlist? = null,
)

class RowAdapter(
    private val onClick: (position: Int, row: Row) -> Unit,
    private val onMore: (position: Int, row: Row, anchor: View) -> Unit,
) : RecyclerView.Adapter<RowAdapter.Holder>() {

    val rows = mutableListOf<Row>()

    fun setRows(list: List<Row>) {
        rows.clear()
        rows += list
        notifyDataSetChanged()
    }

    fun addRows(list: List<Row>) {
        val start = rows.size
        rows += list
        notifyItemRangeInserted(start, list.size)
    }

    fun move(from: Int, to: Int) {
        Collections.swap(rows, from, to)
        notifyItemMoved(from, to)
    }

    override fun getItemCount() = rows.size

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) =
        Holder(ItemTrackBinding.inflate(LayoutInflater.from(parent.context), parent, false))

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val row = rows[position]
        with(holder.binding) {
            title.text = row.title
            subtitle.text = row.subtitle
            thumb.load(row.thumbnail) { crossfade(true) }
            root.setOnClickListener {
                val at = holder.bindingAdapterPosition
                if (at != RecyclerView.NO_POSITION) onClick(at, rows[at])
            }
            more.setOnClickListener {
                val at = holder.bindingAdapterPosition
                if (at != RecyclerView.NO_POSITION) onMore(at, rows[at], it)
            }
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
