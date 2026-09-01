import java.util.*
import org.gradle.api.provider.Provider
import org.gradle.jvm.toolchain.JavaLauncher

val javaLauncher = rootProject.extra["javaLauncher"] as Provider<JavaLauncher>
val repoRoot = rootProject.extra["repoRoot"] as File

plugins {
	id("java")
}

java {
	sourceCompatibility = JavaVersion.VERSION_11
	targetCompatibility = JavaVersion.VERSION_11
}

sourceSets {
	named("main") {
		java.srcDirs(
			"../eagler-source/eag-1_12/src/lwjgl/java"
		)
	}
}

dependencies {
	implementation(rootProject)
	implementation(libs.bundles.common)
	implementation(platform("org.lwjgl:lwjgl-bom:3.3.6"))
	implementation("org.lwjgl:lwjgl")
	implementation("org.lwjgl:lwjgl-egl")
	implementation("org.lwjgl:lwjgl-glfw")
	implementation("org.lwjgl:lwjgl-jemalloc")
	implementation("org.lwjgl:lwjgl-openal")
	implementation("org.lwjgl:lwjgl-opengles")
	implementation("org.java-websocket:Java-WebSocket:1.6.0")
	implementation("dev.onvoid.webrtc:webrtc-java:0.10.0")

	val os = System.getProperty("os.name").lowercase(Locale.ROOT)
	val arch = System.getProperty("os.arch").lowercase(Locale.ROOT)
	val lwjglClassifier = when {
		os.contains("win") -> if (arch.contains("aarch64")) "natives-windows-arm64" else "natives-windows"
		os.contains("mac") -> if (arch.contains("aarch64")) "natives-macos-arm64" else "natives-macos"
		else -> if (arch.contains("aarch64")) "natives-linux-arm64" else "natives-linux"
	}
	runtimeOnly("org.lwjgl:lwjgl::$lwjglClassifier")
	runtimeOnly("org.lwjgl:lwjgl-glfw::$lwjglClassifier")
	runtimeOnly("org.lwjgl:lwjgl-jemalloc::$lwjglClassifier")
	runtimeOnly("org.lwjgl:lwjgl-openal::$lwjglClassifier")
	runtimeOnly("org.lwjgl:lwjgl-opengles::$lwjglClassifier")
}

tasks.withType<Jar> {
	manifest {
		attributes["Main-Class"] = "net.lax1dude.eaglercraft.internal.MainClass"
	}
}
