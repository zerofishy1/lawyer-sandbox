from __future__ import annotations

import pytest

from app.models import Document


@pytest.mark.integration
def test_documents_list_supports_filters_sorting_and_pagination(client, make_user, auth_headers) -> None:
    user = make_user("owner")
    headers = auth_headers(user)

    client.post(
        "/api/v1/documents",
        json={"name": "Alpha contract", "text": "block one\n\nblock two"},
        headers=headers,
    )
    client.post(
        "/api/v1/documents",
        json={"name": "Beta contract", "text": "one\n\ntwo\n\nthree"},
        headers=headers,
    )
    client.post(
        "/api/v1/documents",
        json={"name": "Gamma memo", "text": "single block"},
        headers=headers,
    )

    response = client.get(
        "/api/v1/documents",
        params={
            "q": "contract",
            "min_blocks": 2,
            "sort_by": "name",
            "sort_order": "asc",
            "page": 2,
            "size": 1,
        },
        headers=headers,
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["meta"] == {"page": 2, "size": 1, "total": 2}
    assert [item["name"] for item in payload["items"]] == ["Beta contract"]


@pytest.mark.integration
def test_document_access_is_scoped_to_owner_for_regular_users(client, make_user, auth_headers) -> None:
    owner = make_user("owner")
    stranger = make_user("stranger")
    owner_headers = auth_headers(owner)
    stranger_headers = auth_headers(stranger)

    created = client.post(
        "/api/v1/documents",
        json={"name": "Private document", "text": "secret clause"},
        headers=owner_headers,
    )
    doc_id = created.json()["id"]

    forbidden = client.get(f"/api/v1/documents/{doc_id}", headers=stranger_headers)
    assert forbidden.status_code == 403
    assert forbidden.json()["detail"] == "Forbidden"


@pytest.mark.integration
def test_file_upload_download_and_delete_flow(client, make_user, auth_headers, storage_spy) -> None:
    user = make_user("files-owner")
    headers = auth_headers(user)

    created = client.post(
        "/api/v1/documents",
        json={"name": "With files", "text": "hello\n\nworld"},
        headers=headers,
    )
    doc_id = created.json()["id"]

    upload = client.post(
        f"/api/v1/documents/{doc_id}/files",
        headers=headers,
        files={"file": ("evidence.txt", b"attachment body", "text/plain")},
    )
    assert upload.status_code == 201
    file_id = upload.json()["id"]

    listed = client.get(f"/api/v1/documents/{doc_id}/files", headers=headers)
    assert listed.status_code == 200
    assert listed.json()[0]["filename"] == "evidence.txt"

    filtered = client.get(
        "/api/v1/documents",
        params={"has_files": True},
        headers=headers,
    )
    assert filtered.status_code == 200
    assert filtered.json()["meta"]["total"] == 1
    assert filtered.json()["items"][0]["files_count"] == 1

    download = client.get(f"/api/v1/documents/{doc_id}/files/{file_id}/download", headers=headers)
    assert download.status_code == 200
    assert f"documents/{doc_id}/attachments/" in download.json()["url"]

    deleted = client.delete(f"/api/v1/documents/{doc_id}/files/{file_id}", headers=headers)
    assert deleted.status_code == 204
    assert any(key.startswith(f"documents/{doc_id}/attachments/") for key in storage_spy["deleted"])


@pytest.mark.integration
def test_documents_validate_ranges_and_file_types(client, make_user, auth_headers) -> None:
    user = make_user("validator")
    headers = auth_headers(user)

    created = client.post(
        "/api/v1/documents",
        json={"name": "For validation", "text": "one\n\ntwo"},
        headers=headers,
    )
    doc_id = created.json()["id"]

    bad_range = client.get(
        "/api/v1/documents",
        params={"min_blocks": 3, "max_blocks": 1},
        headers=headers,
    )
    assert bad_range.status_code == 422
    assert bad_range.json()["detail"] == "min_blocks cannot be greater than max_blocks"

    bad_file = client.post(
        f"/api/v1/documents/{doc_id}/files",
        headers=headers,
        files={"file": ("malware.exe", b"MZ", "application/octet-stream")},
    )
    assert bad_file.status_code == 400
    assert "Unsupported file extension" in bad_file.json()["detail"]
