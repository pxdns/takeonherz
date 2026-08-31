group = "net.ada"

sourceSets {
    named("main") {
        java {
            srcDir("src/main/java")
        }
    }
}

dependencies {
    implementation(files("${rootProject.projectDir}/dependencies/1_8_8_u53/wasm_gc.jar"))
    compileOnly(files("${rootProject.projectDir}/dependencies/Herz-Core-1_8/teavm-wasm_gc.jar"))
    compileOnly("org.teavm:teavm-core:0.12.1-EAGLER-R3")
    compileOnly("org.teavm:teavm-jso-apis:0.12.1-EAGLER-R3")

    implementation(project(":common"))
}
