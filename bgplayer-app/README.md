# Background Player

Android app that plays only the sound of YouTube videos, and keeps playing with
the screen locked or the app closed, like a music app.

## Install
Download `BackgroundPlayer.apk` from the root of this repository on your phone,
open it, and allow installing from your browser/file app when Android asks.

## Use
- **Search** tab: search, then tap a video to play it now. The ⋮ menu on a video
  has *Play next*, *Add to queue* and *Add to playlist…*.
- **From the YouTube app:** tap *Share* on a video or playlist and choose
  *Background Player*. You can also paste a link into the search field.
- **History** tab: every video you played, newest first. Remove one with ⋮, or
  clear it all with ⋮ at the top.
- **Playlists** tab: tap + to make one, or use *Add to playlist…* on any video.
  In a playlist: tap a video to play the list from there, ▶ plays all, the
  shuffle button shuffles; hold and drag to reorder, swipe sideways to remove.
  *Queue → Save as playlist* keeps the current queue. Tap the title in the
  mini player to add what's playing to a playlist.
- **Full-screen player:** tap the mini player at the bottom. It has large
  artwork, a seek bar, previous / **back 10 s** / play / **forward 10 s** / next,
  shuffle, repeat (off → all → this video) and the queue. Its ⋮ menu adds the
  video to a playlist. Close it with the arrow or the back gesture.
- **Continues where you stopped:** the app remembers how far you got in each
  video (shown as "continue at 12:30" in lists) and starts from there next time.
  Closing the app or restarting the phone keeps the queue: open the app (or press
  play on your headphones) and it carries on from the same spot. Videos you
  finished start from the beginning again.
- Lock the phone: controls appear on the lock screen and in the notification
  shade, including back/forward 10 seconds (in the expanded notification). Headphone buttons and Bluetooth controls work too.
- Playback pauses for phone calls and when headphones are unplugged.
- Swiping the app away while it plays keeps the music going; stop it from the
  notification.

If music stops after a while with the screen off, your phone's battery saver is
killing it: open *Settings → Apps → Background Player → Battery* and choose
*Unrestricted* (Samsung/Xiaomi phones are the usual culprits).

## How it works
- `YouTube.kt` uses [NewPipeExtractor](https://github.com/TeamNewPipe/NewPipeExtractor)
  (the library behind the NewPipe app) for search and to find each video's
  audio-only stream. No video is downloaded.
- `PlaybackService.kt` is a Media3 `MediaSessionService` with ExoPlayer: a media
  foreground service that Android keeps alive in the background and that drives
  the lock-screen controls. Audio addresses are looked up just before each video
  plays, because YouTube's addresses expire after a few hours.
- `Library.kt` keeps history, playlists, listening positions and the last queue
  in `library.json` in the app's private storage. `PlaybackService` saves
  progress every 5 seconds while playing, and when you pause or skip.
- `MainActivity.kt` is the tabs, queue and mini player.

## When YouTube changes something
YouTube changes its site regularly, which breaks extraction until NewPipeExtractor
releases a fix. Then raise the NewPipeExtractor version in `app/build.gradle.kts`,
raise `versionCode`, rebuild and replace `BackgroundPlayer.apk`.

## Build
Needs JDK 17+ and the Android SDK (platform 36). `./gradlew assembleRelease`
writes `app/build/outputs/apk/release/app-release.apk`, signed with
`app/bgplayer.keystore`. Keep that keystore: updates must be signed with the same
key or Android refuses to install them over the old version.

Note: background playback of YouTube outside its own apps is against YouTube's
terms of service. This app is for personal use.
