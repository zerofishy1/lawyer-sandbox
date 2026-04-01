from __future__ import annotations

from enum import Enum
from typing import Mapping


class Role(str, Enum):
    GUEST = "guest"
    USER = "user"
    MANAGER = "manager"
    ADMIN = "admin"

    
class Permission(str, Enum):
    DOCUMENT_CREATE = "documents:create"
    DOCUMENT_READ = "documents:read"
    DOCUMENT_UPDATE = "documents:update"
    DOCUMENT_DELETE = "documents:delete"
    DOCUMENT_ANALYZE = "documents:analyze"
    DOCUMENT_DOWNLOAD = "documents:download"
    USER_ROLE_MANAGE = "users:manage_roles"


DEFAULT_ROLE = Role.USER
ASSIGNABLE_ROLES = {Role.USER, Role.MANAGER, Role.ADMIN}

ROLE_PERMISSIONS: Mapping[Role, set[Permission]] = {
    Role.GUEST: set(),
    Role.USER: {
        Permission.DOCUMENT_CREATE,
        Permission.DOCUMENT_READ,
        Permission.DOCUMENT_UPDATE,
        Permission.DOCUMENT_DELETE,
        Permission.DOCUMENT_ANALYZE,
        Permission.DOCUMENT_DOWNLOAD,
    },
    Role.MANAGER: {
        Permission.DOCUMENT_CREATE,
        Permission.DOCUMENT_READ,
        Permission.DOCUMENT_UPDATE,
        Permission.DOCUMENT_ANALYZE,
        Permission.DOCUMENT_DOWNLOAD,
    },
    Role.ADMIN: {
        Permission.DOCUMENT_CREATE,
        Permission.DOCUMENT_READ,
        Permission.DOCUMENT_UPDATE,
        Permission.DOCUMENT_DELETE,
        Permission.DOCUMENT_ANALYZE,
        Permission.DOCUMENT_DOWNLOAD,
        Permission.USER_ROLE_MANAGE,
    },
}

# Менеджеру разрешён доступ к любым документам только для этих действий.
MANAGER_GLOBAL_DOCUMENT_PERMISSIONS = {
    Permission.DOCUMENT_READ,
    Permission.DOCUMENT_ANALYZE,
    Permission.DOCUMENT_DOWNLOAD,
}


def normalize_role(raw_role: str | None) -> Role:
    try:
        return Role((raw_role or Role.GUEST.value).lower())
    except ValueError:
        return Role.GUEST


def permissions_for_role(raw_role: str | None) -> set[Permission]:
    role = normalize_role(raw_role)
    return set(ROLE_PERMISSIONS.get(role, set()))


def list_permission_values(raw_role: str | None) -> list[str]:
    return sorted(p.value for p in permissions_for_role(raw_role))


def has_permission(raw_role: str | None, permission: Permission) -> bool:
    return permission in permissions_for_role(raw_role)


def can_access_all_documents(raw_role: str | None, permission: Permission) -> bool:
    role = normalize_role(raw_role)
    if not has_permission(role.value, permission):
        return False
    if role == Role.ADMIN:
        return True
    if role == Role.MANAGER and permission in MANAGER_GLOBAL_DOCUMENT_PERMISSIONS:
        return True
    return False


def can_access_document(raw_role: str | None, permission: Permission, is_owner: bool) -> bool:
    if not has_permission(raw_role, permission):
        return False
    role = normalize_role(raw_role)
    if role == Role.ADMIN:
        return True
    if role == Role.MANAGER and permission in MANAGER_GLOBAL_DOCUMENT_PERMISSIONS:
        return True
    return is_owner
