"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Search,
  UserPlus,
  Edit2,
  ChevronLeft,
  ChevronRight,
  Shield,
  User,
  Package,
  Key,
  Check,
  X,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { Button, Card, CardBody, Modal, Input, Alert } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/utils";
import { UserRole } from "@/types";
import {
  Permission,
  PERMISSION_GROUPS,
  ROLE_PERMISSIONS,
  ROLE_LABELS,
  ROLE_COLORS,
} from "@/lib/permissions";

interface AppUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  customPermissions: Permission[];
  orderCount: number;
  purchaseOrderCount: number;
  createdAt: string;
  isActive: boolean;
}

interface UserStats {
  total: number;
  customers: number;
  warehouse: number;
  admins: number;
  active: number;
}

const ROLE_ICONS: Record<UserRole, React.ElementType> = {
  [UserRole.CUSTOMER]: User,
  [UserRole.WAREHOUSE]: Package,
  [UserRole.ADMIN]: Shield,
};

export default function AdminUsersPage() {
  const { addToast } = useToast();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [stats, setStats] = useState<UserStats>({ total: 0, customers: 0, warehouse: 0, admins: 0, active: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPermissionModalOpen, setIsPermissionModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [showRoleChangeWarning, setShowRoleChangeWarning] = useState(false);
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    userId: string;
    newRole: UserRole;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const itemsPerPage = 10;

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: itemsPerPage.toString(),
      });
      if (roleFilter) params.set("role", roleFilter);
      if (search) params.set("search", search);

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setUsers(json.data.map((u: AppUser) => ({ ...u, customPermissions: [] })));
        setStats(json.stats);
        setTotalUsers(json.pagination.total);
        setTotalPages(json.pagination.totalPages);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, roleFilter, search]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    setCurrentPage(1);
  }, [roleFilter, search]);

  const openEditModal = (user: AppUser) => {
    setEditingUser(user);
    setIsModalOpen(true);
  };

  const openPermissionModal = (user: AppUser) => {
    setEditingUser(user);
    setIsPermissionModalOpen(true);
  };

  const toggleUserStatus = async (userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      const json = await res.json();

      if (json.success) {
        fetchUsers();
      } else {
        addToast(json.error?.message || "오류가 발생했습니다.", "error");
      }
    } catch (error) {
      console.error("Failed to toggle user status:", error);
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChangeRequest = (userId: string, newRole: UserRole) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;

    if (user.role !== newRole) {
      setPendingRoleChange({ userId, newRole });
      setShowRoleChangeWarning(true);
    }
  };

  const confirmRoleChange = async () => {
    if (!pendingRoleChange) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/admin/users/${pendingRoleChange.userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: pendingRoleChange.newRole }),
      });
      const json = await res.json();

      if (json.success) {
        setPendingRoleChange(null);
        setShowRoleChangeWarning(false);
        setIsModalOpen(false);
        fetchUsers();
      } else {
        addToast(json.error?.message || "오류가 발생했습니다.", "error");
      }
    } catch (error) {
      console.error("Failed to change role:", error);
    } finally {
      setSaving(false);
    }
  };

  const updateCustomPermissions = (userId: string, permissions: Permission[]) => {
    setUsers((prev) =>
      prev.map((user) =>
        user.id === userId ? { ...user, customPermissions: permissions } : user
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* 헤더 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">사용자 관리</h1>
          <p className="text-gray-600 mt-1">
            전체 {stats.total}명 (활성 {stats.active}명)
          </p>
        </div>
        <Button onClick={() => { setEditingUser(null); setIsModalOpen(true); }}>
          <UserPlus className="w-4 h-4 mr-2" />
          사용자 추가
        </Button>
      </div>

      {/* 통계 카드 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardBody className="text-center">
            <User className="w-8 h-8 mx-auto text-blue-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900">{stats.customers}</p>
            <p className="text-sm text-gray-500">고객</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <Package className="w-8 h-8 mx-auto text-orange-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900">{stats.warehouse}</p>
            <p className="text-sm text-gray-500">창고 담당</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <Shield className="w-8 h-8 mx-auto text-red-500 mb-2" />
            <p className="text-2xl font-bold text-gray-900">{stats.admins}</p>
            <p className="text-sm text-gray-500">관리자</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="text-center">
            <div className="w-8 h-8 mx-auto bg-green-100 rounded-full flex items-center justify-center mb-2">
              <span className="text-green-600 font-bold">
                {stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0}%
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900">{stats.active}</p>
            <p className="text-sm text-gray-500">활성 사용자</p>
          </CardBody>
        </Card>
      </div>

      {/* 필터 */}
      <Card>
        <CardBody>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="이름, 이메일 검색"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as UserRole | "")}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">전체 역할</option>
              <option value={UserRole.CUSTOMER}>고객</option>
              <option value={UserRole.WAREHOUSE}>창고 담당</option>
              <option value={UserRole.ADMIN}>관리자</option>
            </select>
          </div>
        </CardBody>
      </Card>

      {/* 사용자 테이블 */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                  사용자
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                  역할
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                  추가 권한
                </th>
                <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">
                  주문
                </th>
                <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">
                  가입일
                </th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">
                  상태
                </th>
                <th className="text-center py-3 px-4 text-sm font-medium text-gray-500">
                  액션
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-gray-400" />
                    <p className="text-sm text-gray-500 mt-2">로딩 중...</p>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    사용자가 없습니다.
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const RoleIcon = ROLE_ICONS[user.role];
                  return (
                    <tr
                      key={user.id}
                      className="border-b border-gray-100 hover:bg-gray-50"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                            <span className="text-gray-600 font-medium">
                              {user.name.charAt(0)}
                            </span>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {user.name}
                            </p>
                            <p className="text-xs text-gray-500">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${ROLE_COLORS[user.role]}`}
                        >
                          <RoleIcon className="w-3 h-3" />
                          {ROLE_LABELS[user.role]}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {user.customPermissions.length > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-700">
                            <Key className="w-3 h-3" />
                            {user.customPermissions.length}개 추가
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-900 text-right">
                        {user.orderCount}건
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-500">
                        {formatDate(user.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                            user.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {user.isActive ? "활성" : "비활성"}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditModal(user)}
                            title="사용자 정보 수정"
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openPermissionModal(user)}
                            title="권한 관리"
                          >
                            <Key className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleUserStatus(user.id)}
                            title={user.isActive ? "비활성화" : "활성화"}
                            disabled={saving}
                          >
                            {user.isActive ? (
                              <X className="w-4 h-4 text-red-500" />
                            ) : (
                              <Check className="w-4 h-4 text-green-500" />
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
            <p className="text-sm text-gray-500">
              {(currentPage - 1) * itemsPerPage + 1}-
              {Math.min(currentPage * itemsPerPage, totalUsers)} /{" "}
              {totalUsers}명
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-gray-600">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* 사용자 추가/수정 모달 */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingUser ? "사용자 수정" : "사용자 추가"}
      >
        <form className="space-y-4">
          <Input
            label="이름"
            placeholder="홍길동"
            defaultValue={editingUser?.name || ""}
          />
          <Input
            label="이메일"
            type="email"
            placeholder="user@example.com"
            defaultValue={editingUser?.email || ""}
          />
          <Input
            label="연락처"
            placeholder="010-1234-5678"
            defaultValue={editingUser?.phone || ""}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              역할
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              defaultValue={editingUser?.role || UserRole.CUSTOMER}
              onChange={(e) => {
                if (editingUser) {
                  handleRoleChangeRequest(editingUser.id, e.target.value as UserRole);
                }
              }}
            >
              <option value={UserRole.CUSTOMER}>고객</option>
              <option value={UserRole.WAREHOUSE}>창고 담당</option>
              <option value={UserRole.ADMIN}>관리자</option>
            </select>
            <p className="text-xs text-gray-500 mt-1">
              역할 변경 시 해당 역할의 기본 권한이 적용됩니다
            </p>
          </div>
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setIsModalOpen(false)}
            >
              취소
            </Button>
            <Button type="submit" className="flex-1">
              {editingUser ? "수정" : "추가"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 권한 관리 모달 */}
      <Modal
        isOpen={isPermissionModalOpen}
        onClose={() => setIsPermissionModalOpen(false)}
        title={`권한 관리 - ${editingUser?.name}`}
      >
        {editingUser && (
          <PermissionEditor
            user={editingUser}
            onSave={(permissions) => {
              updateCustomPermissions(editingUser.id, permissions);
              setIsPermissionModalOpen(false);
            }}
            onClose={() => setIsPermissionModalOpen(false)}
          />
        )}
      </Modal>

      {/* 역할 변경 경고 모달 */}
      <Modal
        isOpen={showRoleChangeWarning}
        onClose={() => {
          setShowRoleChangeWarning(false);
          setPendingRoleChange(null);
        }}
        title="역할 변경 확인"
      >
        <div className="space-y-4">
          <Alert variant="warning">
            <AlertTriangle className="w-4 h-4 inline mr-2" />
            역할을 변경하면 기존의 커스텀 권한이 모두 초기화됩니다.
          </Alert>
          <p className="text-sm text-gray-600">
            새 역할: <strong>{pendingRoleChange && ROLE_LABELS[pendingRoleChange.newRole]}</strong>
          </p>
          <p className="text-sm text-gray-600">
            이 역할의 기본 권한이 적용됩니다. 계속하시겠습니까?
          </p>
          <div className="flex gap-3 pt-4">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setShowRoleChangeWarning(false);
                setPendingRoleChange(null);
              }}
            >
              취소
            </Button>
            <Button className="flex-1" onClick={confirmRoleChange} disabled={saving}>
              {saving ? "변경 중..." : "변경"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// 권한 편집 컴포넌트
function PermissionEditor({
  user,
  onSave,
  onClose,
}: {
  user: AppUser;
  onSave: (permissions: Permission[]) => void;
  onClose: () => void;
}) {
  const [customPermissions, setCustomPermissions] = useState<Permission[]>(
    user.customPermissions
  );

  const rolePermissions = ROLE_PERMISSIONS[user.role];

  const togglePermission = (permission: Permission) => {
    if (rolePermissions.includes(permission)) {
      return;
    }

    setCustomPermissions((prev) =>
      prev.includes(permission)
        ? prev.filter((p) => p !== permission)
        : [...prev, permission]
    );
  };

  return (
    <div className="space-y-6">
      {/* 현재 역할 정보 */}
      <div className="p-3 bg-gray-50 rounded-lg">
        <p className="text-sm text-gray-600">
          현재 역할: <strong className={ROLE_COLORS[user.role].replace("bg-", "text-").split(" ")[1]}>{ROLE_LABELS[user.role]}</strong>
        </p>
        <p className="text-xs text-gray-500 mt-1">
          기본 권한 {rolePermissions.length}개 포함
        </p>
      </div>

      {/* 권한 그룹별 체크박스 */}
      <div className="space-y-4 max-h-96 overflow-y-auto">
        {PERMISSION_GROUPS.map((group) => (
          <div key={group.id} className="border rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-2">{group.label}</h4>
            <p className="text-xs text-gray-500 mb-3">{group.description}</p>

            <div className="space-y-2">
              {group.permissions.map((perm) => {
                const isRolePermission = rolePermissions.includes(perm.id);
                const isCustomPermission = customPermissions.includes(perm.id);
                const hasAccess = isRolePermission || isCustomPermission;

                return (
                  <label
                    key={perm.id}
                    className={`flex items-start gap-3 p-2 rounded cursor-pointer transition-colors ${
                      isRolePermission
                        ? "bg-blue-50 cursor-not-allowed"
                        : hasAccess
                        ? "bg-green-50"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={hasAccess}
                      disabled={isRolePermission}
                      onChange={() => togglePermission(perm.id)}
                      className="mt-0.5 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          {perm.label}
                        </span>
                        {isRolePermission && (
                          <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded">
                            기본 권한
                          </span>
                        )}
                        {isCustomPermission && (
                          <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded">
                            추가됨
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">{perm.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 저장 버튼 */}
      <div className="flex gap-3 pt-4 border-t">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          취소
        </Button>
        <Button className="flex-1" onClick={() => onSave(customPermissions)}>
          저장 ({customPermissions.length}개 추가 권한)
        </Button>
      </div>
    </div>
  );
}
