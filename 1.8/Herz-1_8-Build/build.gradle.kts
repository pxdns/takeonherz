plugins {
	id("java")
}
val javaLauncher = javaToolchains.launcherFor {
	languageVersion.set(JavaLanguageVersion.of(17))
}
val repoRoot = rootDir;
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

sourceSets {
	named("main") {
		java.srcDirs(
			"eagler-source/eag-1_8/src/main/java",
			"eagler-source/eag-1_8/src/game/java",
			"eagler-source/eag-1_8/src/protocol-game/java",
			"eagler-source/eag-1_8/src/protocol-relay/java",
			"eagler-source/eag-1_8/src/platform-api/java",
			"src/api/java"
		)
	}
}

dependencies {
	implementation(libs.bundles.common)
}

tasks.withType<Jar> {
	entryCompression = ZipEntryCompression.STORED
	// TeaVM will fail if anything from platform-api is in the JAR
	fileTree("eagler-source/eag-1_8/src/platform-api/java").visit {
		if (!isDirectory) {
			if (path.endsWith(".java")) {
				exclude(path.substring(0, path.length - 5) + ".class")
			}
		}
	}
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