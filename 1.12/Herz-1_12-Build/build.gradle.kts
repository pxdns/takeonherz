plugins {
	id("java")
}

val javaLauncher = javaToolchains.launcherFor {
	languageVersion.set(JavaLanguageVersion.of(17))
}
val repoRoot = rootDir

allprojects {
	extra["javaLauncher"] = javaLauncher
	extra["repoRoot"] = repoRoot
	apply(plugin = "eclipse")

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
	sourceCompatibility = JavaVersion.VERSION_11
	targetCompatibility = JavaVersion.VERSION_11
}

// 1.12.2 has no separate platform-api or protocol-relay source dirs.
sourceSets {
	named("main") {
		java.srcDirs(
			"eagler-source/eag-1_12/src/main/java",
			"eagler-source/eag-1_12/src/game/java",
			"eagler-source/eag-1_12/src/protocol-game/java",
			"src/api/java"
		)
	}
}

dependencies {
	implementation(libs.bundles.common)
}

tasks.withType<Jar> {
	entryCompression = ZipEntryCompression.STORED
}

tasks.named("classes") {
	finalizedBy(buildPackages)
}

val buildPackages = tasks.register<Exec>("compileWithCommon") {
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
		"common"
	)
}
