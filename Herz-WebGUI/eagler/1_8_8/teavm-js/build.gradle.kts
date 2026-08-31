group = "net.ada"

sourceSets {
    named("main") {
        java {
            srcDir("src/main/java")
        }
    }
}

dependencies {
    implementation(files("${rootProject.projectDir}/dependencies/1_8_8_u53/javascript.jar"))
    compileOnly(files("${rootProject.projectDir}/dependencies/Herz-Core-1_8/teavm-js.jar"))
    compileOnly("org.teavm:teavm-core:0.9.2")
    compileOnly("org.teavm:teavm-jso-apis:0.9.2")
    implementation(project(":common"))

}
