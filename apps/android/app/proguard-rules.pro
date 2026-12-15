# ---- Gson / Retrofit: keep generic types and annotations ----
-keepattributes Signature
-keepattributes *Annotation*
-keepattributes InnerClasses,EnclosingMethod

# DTOs parsed by Gson (field names must survive R8)
-keep class com.app.android.data.dtos.** { *; }
# Cached as JSON in SharedPreferences (DogPreferences, TypeToken)
-keep class com.app.android.data.local.models.** { *; }

# Any class using @SerializedName keeps its fields
-keepclassmembers class * {
    @com.google.gson.annotations.SerializedName <fields>;
}

# Gson TypeToken (used in DogPreferences)
-keep class com.google.gson.reflect.TypeToken { *; }
-keep class * extends com.google.gson.reflect.TypeToken

# Retrofit service interfaces
-keep,allowobfuscation,allowshrinking interface retrofit2.Call
-keepclassmembers,allowshrinking,allowobfuscation interface * {
    @retrofit2.http.* <methods>;
}
-dontwarn retrofit2.**
-dontwarn okhttp3.**
-dontwarn okio.**

-keep class kotlin.text.** { *; }