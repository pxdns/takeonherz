val repoRoot = rootDir.resolve("..").resolve("..").resolve("..").canonicalFile

plugins {
	id("java-library")
}

allprojects {
	repositories {
		mavenCentral()
	}

	plugins.withId("java") {
		java {
			toolchain {
				languageVersion = JavaLanguageVersion.of(17)
			}
		}
	}
}

java {
	sourceCompatibility = JavaVersion.VERSION_17
	targetCompatibility = JavaVersion.VERSION_17
}

// 1.12 has no separate platform-api or protocol-relay dir.
sourceSets {
	named("main") {
		java {
			srcDirs(
				"eag-1_12/src/main/java",
				"eag-1_12/src/game/java",
				"eag-1_12/src/protocol-game/java",
				"build-targets/common/src/main/java",
				"../common/src/main/java"
			)
		}
	}
}

dependencies {
	implementation(libs.bundles.common)
	api("net.lenni0451.classtransform:mixinsdummy:1.15.1")
	api("net.lenni0451.classtransform:core:1.15.1")
}

val javaLauncher = javaToolchains.launcherFor {
	languageVersion.set(JavaLanguageVersion.of(17))
}

val syncHerzAssets = tasks.register<Sync>("syncHerzAssets") {
	from(file("resources/assets/herz"))
	into(file("eag-1_12/desktopRuntime/resources/assets/herz"))
}

val applyCommonMixins = tasks.register<Exec>("applyCommonMixins") {
	dependsOn("classes")
	val javaExecutable = javaLauncher.get().executablePath.asFile
	commandLine(
		javaExecutable,
		"-jar",
		repoRoot.resolve("build-tools/mixins-1.0-SNAPSHOT-all.jar"),
		repoRoot.resolve("src/eag/1_12_2/build/classes/java/main"),
		repoRoot.resolve("src/eag/1_12_2/build-targets/common/src/main/resources/mixin-targets.json")
	)
}

tasks.withType<Jar> {
	dependsOn(syncHerzAssets)
	dependsOn(applyCommonMixins)
	entryCompression = ZipEntryCompression.STORED
}

val buildAllPlatforms = tasks.register("buildAllPlatforms") {
	dependsOn(tasks.named("jar"))
	dependsOn(gradle.includedBuild("eag-1_12").task(":teavm-js:generateJavaScript"))
	dependsOn(gradle.includedBuild("eag-1_12").task(":teavm-wasm_gc:generateWasmGC"))
	dependsOn(gradle.includedBuild("eag-1_12").task(":desktop:jar"))
}
