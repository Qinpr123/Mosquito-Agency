"""Generate blank home panel backgrounds from the approved Jimeng drafts."""
from ark_book_tabs import generate, source

if __name__ == "__main__":
    generate("panel-bases", [source.parent / "jimeng" / f"{name}.png"
                             for name in ("C1", "D1a", "E2a")])
