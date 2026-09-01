import java.util.*
import org.gradle.api.provider.Provider
import org.gradle.jvm.toolchain.JavaLauncher
val javaLauncher =
	rootProject.extra["javaLauncher"] as Provider<JavaLauncher>

val repoRoot =
	rootProject.extra["repoRoot"] as File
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
			"../eagler-source/eag-1_8/src/lwjgl/java"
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
	implementation(
		files(
			"../eagler-source/eag-1_8/desktopRuntime/codecjorbis-20101023.jar",
			"../eagler-source/eag-1_8/desktopRuntime/codecwav-20101023.jar",
			"../eagler-source/eag-1_8/desktopRuntime/soundsystem-20120107.jar",
			"../eagler-source/eag-1_8/desktopRuntime/UnsafeMemcpy.jar"
		)
	)

}

tasks.register<JavaExec>("eaglercraftDebugRuntime") {
	group = "desktopruntime"
	description = "Runs the desktop runtime"
	classpath += sourceSets["main"].runtimeClasspath

	val daArgs: MutableList<String> = mutableListOf(
		"-Xmx1G",
		"-Xms1G"
	)

	if (System.getProperty("os.name").lowercase(Locale.getDefault()).contains("mac")) {
		daArgs += "-XstartOnFirstThread"
	}

	jvmArgs = daArgs

	workingDir = file("../eagler-source/eag-1_8/desktopRuntime")
	systemProperties = mapOf(
		"java.library.path" to workingDir.absolutePath
	)

	environment("LD_LIBRARY_PATH", workingDir.absolutePath)
	environment("__GL_THREADED_OPTIMIZATIONS", "0") // Hurts performance, fixes Nvidia crash on Linux

	mainClass = "net.lax1dude.eaglercraft.v1_8.internal.lwjgl.MainClass"
}

tasks.named("classes") {
	finalizedBy(buildPackages)
}

val buildPackages = tasks.register<Exec>("compileWithJS") {
	dependsOn("classes")
	val javaExecutable = javaLauncher.get().executablePath.asFile

	commandLine(
		javaExecutable,
		"-jar",
		repoRoot.resolve("build-tools/compositer-0.0-all.jar"),
		repoRoot.resolve("herz-platform.json"),
		repoRoot,
		repoRoot.resolve("packages"),
		repoRoot.resolve("resource"),
		"desktop"
	)
}