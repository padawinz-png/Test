# Background Player

Android app that plays only the sound of YouTube videos, and keeps playing with
the screen locked or the app closed, like a music app.

## Install
Download `BackgroundPlayer.apk` from the root of this repository on your phone,
open it, and allow installing from your browser/file app when Android asks.

## Use
- **Search** at the top, then tap a video to play it now, or tap the list icon
  to add it to the queue.
- **From the YouTube app:** tap *Share* on a video or playlist and choose
  *Background Player*. You can also paste a link into the search field.
- Lock the phone: controls appear on the lock screen and in the notification
  shade. Headphone buttons and Bluetooth controls work too.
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
- `MainActivity.kt` is the search screen, queue and mini player.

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
