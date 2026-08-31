group = "net.ada"

sourceSets {
    named("main") {
        java {
            srcDir("src/main/java")
            srcDir("../../../src/core/java")
            srcDir("../../../src/platform-api/java")
        }
    }
}
tasks.withType<Jar> {
    entryCompression = ZipEntryCompression.STORED
    // TeaVM will fail if anything from platform-api is in the JAR
    fileTree("../../../src/platform-api/java").visit {
        if (!isDirectory) {
            if (path.endsWith(".java")) {
                exclude(path.substring(0, path.length - 5) + ".class")
            }
        }
    }
}

dependencies {
    implementation(files("${rootProject.projectDir}/dependencies/1_8_8_u53/platform-api.jar"))
}
