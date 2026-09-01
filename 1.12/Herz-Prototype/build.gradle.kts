plugins {
    id("java")
}

group = "dev.admanatine"
version = "1.0-SNAPSHOT"

repositories {
    mavenCentral()
}

val buildEagler1122 = tasks.register("buildEagler1122") {
    group = "build"
    description = "Builds the Eaglercraft 1.12.2 client and all platform jars."
    dependsOn(gradle.includedBuild("1_12_2").task(":buildAllPlatforms"))
}

tasks.named("build") {
    dependsOn(buildEagler1122)
}
