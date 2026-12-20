"""Publish just the Scanner icon using the Python environment that runs Storeship."""
from hashlib import sha256
from pathlib import Path

from storeship.config import Project
from storeship.stores.play import GooglePlay

ROOT = Path(__file__).resolve().parents[2]
config = Project.load(ROOT / "storeship.play.yml").platform_config("android")
directory = ROOT / config.metadata_dir
icon = directory / "icon.png"
locale = "en-US"
if config.package != "me.teag.scanner" or not icon.is_file():
    raise SystemExit("Check Scanner package and icon.png before uploading.")
store = GooglePlay(config)


def current_hashes():
    service = store._service()
    edit = store._edit(service)
    args = dict(packageName=config.package, editId=edit)
    try:
        images = service.edits().images().list(
            **args, language=locale, imageType="icon"
        ).execute().get("images", [])
        return [item.get("sha256") for item in images]
    finally:
        service.edits().delete(**args).execute()


if __name__ == "__main__":
    from tempfile import TemporaryDirectory

    digest = sha256(icon.read_bytes()).hexdigest()
    if digest not in current_hashes():
        # Only pass the icon to Storeship so unrelated listing assets stay intact.
        with TemporaryDirectory() as folder:
            (Path(folder) / "icon.png").write_bytes(icon.read_bytes())
            if store.publish_listing_graphics(Path(folder), locale) != 1:
                raise SystemExit("Storeship did not upload the icon.")
        if digest not in current_hashes():
            raise SystemExit("Play did not return the expected icon SHA-256.")
    print(f"Verified {config.package} {locale} icon {digest}")
