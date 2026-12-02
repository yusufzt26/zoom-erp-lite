plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.zoomtech.myzt"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.zoomtech.myzt"
        minSdk = 26          // Health Connect needs Android 8.0 or newer
        targetSdk = 34      // 34 keeps the classic status bar (35 forces edge-to-edge drawing)
        // Raise both for every new app file sent to employees (Android only installs a higher versionCode over an old one)
        versionCode = 2
        versionName = "1.1"
        // The live employee site the app opens; screens update with normal Netlify deploys
        buildConfigField("String", "SITE", "\"https://zoom-erp-lite.netlify.app\"")
    }

    buildFeatures { buildConfig = true }

    buildTypes {
        release {
            // Signed outside Gradle with the MY ZT key (see android/README.md), so no signingConfig here
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    lint { checkReleaseBuilds = false }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("androidx.work:work-runtime-ktx:2.9.1")   // MY ZT alerts: background check every ~15 minutes
}
