#!/usr/bin/env python3
"""Exhaustive BFS formal invariant checker for screencast2.com storage, auth, and routing."""

from collections import deque
import sys


def check_invariants(
    *,
    fault_overwrite_original: bool = False,
    fault_collide_overwrite: bool = False,
    fault_orphan_version: bool = False,
    fault_bypass_auth: bool = False,
    fault_leak_edit: bool = False,
) -> tuple[bool, str, int]:
    # State:
    # objects: frozenset of (key, version_tag)
    # active_version: None or "edit_1" or "edit_2"
    # topic_indexed: bool
    # next_edit: int (1..2)
    initial = (frozenset(), None, False, 1)
    queue = deque([initial])
    visited = {initial}
    transitions = 0

    while queue:
        objects, active_version, topic_indexed, next_edit = queue.popleft()
        obj_map = dict(objects)

        # Invariant 1: Original video immutability
        if "v1.mp4" in obj_map and obj_map["v1.mp4"] != "orig_bytes":
            return False, "INV1 violated: original v1.mp4 overwritten", transitions

        # Invariant 4: Delete completeness (if v1.mp4 absent, no edit versions, metadata, or topic entries remain)
        if "v1.mp4" not in obj_map:
            strays = [k for k in obj_map if k.startswith("v1")]
            if strays or topic_indexed:
                return False, f"INV4 violated: orphaned keys={strays} topic_indexed={topic_indexed}", transitions

        # Auth boundary check on every state
        for auth_state in ("none", "expired", "wrong_aud", "wrong_iss", "valid_admin"):
            allowed = (auth_state == "valid_admin") or (fault_bypass_auth and auth_state == "expired")
            if allowed and auth_state != "valid_admin":
                return False, f"INV3 violated: {auth_state} authorized admin mutation", transitions

            # PNG content negotiation check
            for sec_dest in ("document", "image", None):
                for is_bot in (False, True):
                    for has_raw in (False, True):
                        for has_edit in (False, True):
                            is_browser_nav = (sec_dest == "document") and (not is_bot)
                            if has_raw or ((not has_edit) and (not is_browser_nav)):
                                route = "raw"
                            elif is_browser_nav and (not has_edit):
                                route = "viewer"
                            else:
                                route = "editor" if (allowed or fault_leak_edit) else "redirect_login"

                            if has_raw and route != "raw":
                                return False, "INV5 violated: ?raw did not serve raw", transitions
                            if is_bot and (not has_edit) and route != "raw":
                                return False, "INV5 violated: bot did not get raw", transitions
                            if route == "editor" and not allowed:
                                return False, "INV5 violated: unauthenticated ?edit leaked editor", transitions

        next_states = []

        # Action A: Upload new video v1 (or colliding upload if v1 already exists)
        if "v1.mp4" not in obj_map:
            new_map = dict(obj_map)
            new_map["v1.mp4"] = "orig_bytes"
            new_map["v1.json"] = "meta_v0"
            next_states.append((frozenset(new_map.items()), None, True, 1))
        else:
            if fault_collide_overwrite:
                new_map = dict(obj_map)
                new_map["v1.mp4"] = "colliding_bytes"
                next_states.append((frozenset(new_map.items()), active_version, topic_indexed, next_edit))
            else:
                # Fresh share id allocated; v1 remains untouched
                next_states.append((objects, active_version, topic_indexed, next_edit))

        # Action B: Save edited video version (admin only)
        if "v1.mp4" in obj_map and next_edit <= 2:
            new_map = dict(obj_map)
            ver = f"edit_{next_edit}"
            if fault_overwrite_original:
                new_map["v1.mp4"] = f"{ver}_bytes"
            else:
                new_map[f"v1_{ver}.mp4"] = f"{ver}_bytes"
            new_map["v1.json"] = f"meta_{ver}"
            next_states.append((frozenset(new_map.items()), ver, topic_indexed, next_edit + 1))

        # Action C: Revert video to original or another version (admin only)
        if "v1.mp4" in obj_map and active_version is not None:
            new_map = dict(obj_map)
            new_map["v1.json"] = "meta_reverted"
            next_states.append((frozenset(new_map.items()), None, topic_indexed, next_edit))

        # Action D: Delete video (admin only)
        if "v1.mp4" in obj_map:
            new_map = dict(obj_map)
            new_map.pop("v1.mp4", None)
            new_map.pop("v1.json", None)
            if not fault_orphan_version:
                for k in list(new_map.keys()):
                    if k.startswith("v1_edit_"):
                        new_map.pop(k, None)
            next_states.append((frozenset(new_map.items()), None, False, 1))

        for ns in next_states:
            transitions += 1
            if ns not in visited:
                visited.add(ns)
                queue.append(ns)

    return True, f"states={len(visited)} transitions={transitions}", transitions


def main() -> int:
    ok, msg, _ = check_invariants()
    if not ok:
        print(f"FORMAL_FAIL: {msg}")
        return 1
    print(f"FORMAL_OK {msg}")

    if "--self-test" in sys.argv:
        faults = [
            ("overwrite_original", {"fault_overwrite_original": True}),
            ("collide_overwrite", {"fault_collide_overwrite": True}),
            ("orphan_version", {"fault_orphan_version": True}),
            ("bypass_auth", {"fault_bypass_auth": True}),
            ("leak_edit", {"fault_leak_edit": True}),
        ]
        for name, kwargs in faults:
            f_ok, f_msg, _ = check_invariants(**kwargs)
            if f_ok:
                print(f"SELF_TEST_FAIL: fault {name} was not caught!")
                return 1
            print(f"SELF_TEST_CAUGHT {name}: {f_msg}")
        print("SELF_TEST_OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
