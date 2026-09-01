import com.resentclient.oss.eaglercraft.build.impl.wasm
import org.teavm.gradle.api.OptimizationLevel
import org.teavm.gradle.api.WasmDebugInfoLocation
import org.teavm.gradle.api.WasmDebugInfoLevel
import org.gradle.api.provider.Provider
import org.gradle.jvm.toolchain.JavaLauncher

val javaLauncher = rootProject.extra["javaLauncher"] as Provider<JavaLauncher>
val repoRoot = rootProject.extra["repoRoot"] as File

plugins {
	id("java")
	// 1.12 uses 0.11.0-EAGLER-R1 for wasm-gc (vs 0.12.1-EAGLER-R3 in 1.8)
	id("org.teavm") version "0.11.0-EAGLER-R1"
	id("com.resentclient.oss.eaglercraft.build") version "0.0.0"
}

java {
	sourceCompatibility = JavaVersion.VERSION_17
	targetCompatibility = JavaVersion.VERSION_17
}

sourceSets {
	named("main") {
		java.srcDirs(
			"../eagler-source/eag-1_12/src/wasm-gc-teavm/java"
		)
		resources.srcDirs(
			"../eagler-source/eag-1_12/src/teavm/resources"
		)
	}
}

repositories {
	maven {
		name = "eagler-teavm"
		url = uri("https://eaglercraft-teavm-fork.github.io/maven/")
	}
}

dependencies {
	teavm(teavm.libs.jso)
	teavm(teavm.libs.jsoApis)
	compileOnly("org.teavm:teavm-core:0.11.0-EAGLER-R1")
	implementation(rootProject)
	implementation(libs.jorbis)
	implementation(libs.bundles.common)
}

val wasmFolder = "javascript"
val wasmOutputFileName = "classes.wasm"

teavm.wasmGC {
	targetFileName = "../$wasmOutputFileName"
	optimization = OptimizationLevel.AGGRESSIVE
	outOfProcess = false
	fastGlobalAnalysis = false
	processMemory = 2048
	entryPointName = "main"
	mainClass = "net.lax1dude.eaglercraft.internal.teavm.MainClass"
	debugInfoLevel = WasmDebugInfoLevel.NONE
	debugInfoLocation = WasmDebugInfoLocation.EXTERNAL
}

tasks.named("generateWasmGC") {
	dependsOn(rootProject.tasks.named("jar"))
}

tasks.named("build") {
	dependsOn("generateWasmGC")
}
