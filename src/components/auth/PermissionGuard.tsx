"use client";

import { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert, ArrowLeft } from "lucide-react";
import { UserRole } from "@/types";
import {
  Permission,
  hasPermission,
  hasAnyPermission,
  getDefaultPageForRole,
  ROLE_LABELS,
} from "@/lib/permissions";
import { Button, Card, CardBody } from "@/components/ui";

interface PermissionGuardProps {
  children: ReactNode;
  /** 필요한 권한 (하나 또는 배열) */
  permission?: Permission | Permission[];
  /** 필요한 역할 */
  role?: UserRole | UserRole[];
  /** 현재 사용자 역할 */
  userRole: UserRole;
  /** 사용자의 추가 권한 (커스텀 권한) */
  customPermissions?: Permission[];
  /** 권한 없을 때 표시할 컴포넌트 */
  fallback?: ReactNode;
  /** 권한 없을 때 숨김 처리 (에러 메시지 없이) */
  hideOnUnauthorized?: boolean;
}

/**
 * 권한이 필요한 컴포넌트를 감싸는 가드 컴포넌트
 *
 * @example
 * // 특정 권한이 필요한 경우
 * <PermissionGuard permission={PERMISSIONS.USER_EDIT} userRole={user.role}>
 *   <EditUserButton />
 * </PermissionGuard>
 *
 * @example
 * // 여러 권한 중 하나만 있으면 되는 경우
 * <PermissionGuard
 *   permission={[PERMISSIONS.ORDER_VIEW_OWN, PERMISSIONS.ORDER_VIEW_ALL]}
 *   userRole={user.role}
 * >
 *   <OrderList />
 * </PermissionGuard>
 *
 * @example
 * // 특정 역할만 접근 가능한 경우
 * <PermissionGuard role={UserRole.ADMIN} userRole={user.role}>
 *   <AdminPanel />
 * </PermissionGuard>
 */
export function PermissionGuard({
  children,
  permission,
  role,
  userRole,
  customPermissions,
  fallback,
  hideOnUnauthorized = false,
}: PermissionGuardProps) {
  // 역할 체크
  if (role) {
    const allowedRoles = Array.isArray(role) ? role : [role];
    if (!allowedRoles.includes(userRole)) {
      if (hideOnUnauthorized) return null;
      if (fallback) return <>{fallback}</>;
      return <UnauthorizedMessage userRole={userRole} />;
    }
  }

  // 권한 체크
  if (permission) {
    const permissions = Array.isArray(permission) ? permission : [permission];
    const hasAccess = hasAnyPermission(userRole, permissions, customPermissions);

    if (!hasAccess) {
      if (hideOnUnauthorized) return null;
      if (fallback) return <>{fallback}</>;
      return <UnauthorizedMessage userRole={userRole} />;
    }
  }

  return <>{children}</>;
}

/**
 * 권한 없음 메시지 컴포넌트
 */
function UnauthorizedMessage({ userRole }: { userRole: UserRole }) {
  const router = useRouter();
  const defaultPage = getDefaultPageForRole(userRole);

  return (
    <div className="flex items-center justify-center min-h-[400px] p-6">
      <Card className="max-w-md w-full">
        <CardBody className="text-center">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">접근 권한 없음</h2>
          <p className="text-gray-600 mb-4">
            이 페이지에 접근할 권한이 없습니다.
            <br />
            현재 역할: <span className="font-medium">{ROLE_LABELS[userRole]}</span>
          </p>
          <div className="flex gap-2 justify-center">
            <Button variant="secondary" onClick={() => router.back()}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              뒤로 가기
            </Button>
            <Button onClick={() => router.push(defaultPage)}>
              홈으로 이동
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

/**
 * 권한에 따라 요소 표시/숨김을 결정하는 간단한 컴포넌트
 *
 * @example
 * <CanAccess permission={PERMISSIONS.USER_DELETE} userRole={user.role}>
 *   <DeleteButton />
 * </CanAccess>
 */
export function CanAccess({
  children,
  permission,
  role,
  userRole,
  customPermissions,
}: {
  children: ReactNode;
  permission?: Permission | Permission[];
  role?: UserRole | UserRole[];
  userRole: UserRole;
  customPermissions?: Permission[];
}) {
  return (
    <PermissionGuard
      permission={permission}
      role={role}
      userRole={userRole}
      customPermissions={customPermissions}
      hideOnUnauthorized
    >
      {children}
    </PermissionGuard>
  );
}

/**
 * 권한 체크 훅
 *
 * @example
 * const { hasAccess, checkPermission } = usePermission(UserRole.CUSTOMER);
 * if (checkPermission(PERMISSIONS.ORDER_CREATE)) {
 *   // 주문 생성 가능
 * }
 */
export function usePermissionCheck(
  userRole: UserRole,
  customPermissions?: Permission[]
) {
  const checkPermission = (permission: Permission) => {
    return hasPermission(userRole, permission, customPermissions);
  };

  const checkAnyPermission = (permissions: Permission[]) => {
    return hasAnyPermission(userRole, permissions, customPermissions);
  };

  const checkRole = (allowedRoles: UserRole | UserRole[]) => {
    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
    return roles.includes(userRole);
  };

  return {
    checkPermission,
    checkAnyPermission,
    checkRole,
    userRole,
  };
}
