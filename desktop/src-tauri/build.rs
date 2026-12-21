fn main() {
    tauri_build::try_build(
        tauri_build::Attributes::new()
            .app_manifest(tauri_build::AppManifest::new().commands(&["geo_load", "geo_render"])),
    )
    .expect("tauri build");
}
