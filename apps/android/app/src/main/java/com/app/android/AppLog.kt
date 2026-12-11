package com.app.android

import android.util.Log

object AppLog {
    fun d(
        tag: String,
        msg: String,
    ) {
        if (BuildConfig.DEBUG) Log.d(tag, msg)
    }

    fun w(
        tag: String,
        msg: String,
        tr: Throwable? = null,
    ) {
        if (BuildConfig.DEBUG) Log.w(tag, msg, tr)
    }

    fun e(
        tag: String,
        msg: String,
        tr: Throwable? = null,
    ) {
        if (BuildConfig.DEBUG) Log.e(tag, msg, tr)
    }
}
