import com.resentclient.oss.eaglercraft.build.impl.js
import org.teavm.gradle.api.OptimizationLevel
import org.teavm.gradle.tasks.GenerateJavaScriptTask
import org.gradle.api.provider.Provider
import org.gradle.jvm.toolchain.JavaLauncher

val javaLauncher = rootProject.extra["javaLauncher"] as Provider<JavaLauncher>
val repoRoot = rootProject.extra["repoRoot"] as File

buildscript {
	dependencies {
		classpath(files("../eagler-source/eag-1_12/src/teavmc-classpath/resources"))
	}
}

plugins {
	id("java")
	id("org.teavm") version "0.9.2"
	id("com.resentclient.oss.eaglercraft.build") version "0.0.0"
}

java {
	sourceCompatibility = JavaVersion.VERSION_17
	targetCompatibility = JavaVersion.VERSION_17
}

sourceSets {
	named("main") {
		java.srcDirs(
			"../eagler-source/eag-1_12/src/teavm/java"
		)
		resources.srcDirs(
			"../eagler-source/eag-1_12/src/teavm/resources"
		)
	}
}

dependencies {
	teavm(teavm.libs.jso)
	teavm(teavm.libs.jsoApis)
	compileOnly("org.teavm:teavm-core:0.9.2")
	implementation(rootProject)
	implementation(libs.jorbis)
	implementation(libs.bundles.common)
}

val jsFolder = "javascript"
val jsFileName = "classes.js"

teavm.js {
	obfuscated = true
	sourceMap = true
	targetFileName = "../$jsFileName"
	optimization = OptimizationLevel.BALANCED
	outOfProcess = false
	fastGlobalAnalysis = false
	processMemory = 2048
	entryPointName = "main"
	mainClass = "net.lax1dude.eaglercraft.internal.teavm.MainClass"
}

tasks.named("generateJavaScript") {
	dependsOn(rootProject.tasks.named("jar"))
}

val compileEPK = tasks.register<Exec>("compileEPK") {
	dependsOn("generateJavaScript")
	val javaExecutable = javaLauncher.get().executablePath.asFile
	commandLine(
		javaExecutable, "-jar",
		repoRoot.resolve("teavm-js/buildtools/CompileEPK.jar"),
		repoRoot.resolve("teavm-js/$jsFolder")
	)
}

tasks.named("build") {
	dependsOn(compileEPK)
}
