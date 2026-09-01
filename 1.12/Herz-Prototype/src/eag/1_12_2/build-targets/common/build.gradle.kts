plugins {
	id("java")
}

java {
	sourceCompatibility = JavaVersion.VERSION_17
	targetCompatibility = JavaVersion.VERSION_17
}

sourceSets {
	named("main") {
		java {
			srcDirs("src/main/java")
		}
		resources {
			srcDirs("src/main/resources")
		}
	}
}

dependencies {
	implementation(rootProject)
	implementation(libs.bundles.common)
	api("net.lenni0451.classtransform:mixinsdummy:1.15.1")
	api("net.lenni0451.classtransform:core:1.15.1")
}
