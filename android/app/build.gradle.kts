plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.agendago"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.agendago"
        minSdk = 29
        targetSdk = 34
        // Cada compilación en GitHub lleva un número mayor, para que el móvil la acepte como actualización.
        versionCode = (System.getenv("VERSION_CODE") ?: "1").toInt()
        versionName = "1.${System.getenv("VERSION_CODE") ?: "0"}"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        // Firma propia, si GitHub la tiene guardada como secreto del repositorio: con ella cada versión se instala encima de la anterior.
        System.getenv("KEYSTORE_FILE")?.let { path ->
            create("release") {
                storeFile = file(path)
                storeType = "pkcs12"
                storePassword = System.getenv("KEYSTORE_PASS")
                keyAlias = "agenda"
                keyPassword = System.getenv("KEYSTORE_PASS")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // shortcut: sin firma propia se usa la de pruebas, distinta en cada compilación, y hay que desinstalar antes de actualizar. Guardar una firma fija en el repositorio lo arregla.
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
            // Solo móviles reales; el emulador de las pruebas usa la versión de depuración, que lleva todas las arquitecturas.
            ndk { abiFilters.addAll(listOf("arm64-v8a", "armeabi-v7a")) }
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
    // Reconocimiento de texto en el propio móvil, sin conexión.
    implementation("com.google.mlkit:text-recognition:16.0.1")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test:core:1.6.1")
}
