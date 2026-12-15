package com.padawinz.bgplayer

import android.app.Application
import okhttp3.OkHttpClient
import org.schabi.newpipe.extractor.NewPipe
import org.schabi.newpipe.extractor.localization.ContentCountry
import org.schabi.newpipe.extractor.localization.Localization
import java.util.Locale
import java.util.concurrent.TimeUnit

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Library.init(this)
        val client = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .build()
        val locale = Locale.getDefault()
        val country = locale.country.ifEmpty { "US" }
        NewPipe.init(
            NetDownloader(client),
            Localization(locale.language.ifEmpty { "en" }, country),
            ContentCountry(country),
        )
    }
}
