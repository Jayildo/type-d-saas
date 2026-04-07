"use client";

import { useState, useEffect, useCallback } from "react";
import { User, Mail, Phone, Lock, Save, Bell, Shield, RefreshCw, AlertCircle } from "lucide-react";
import { Button, Card, CardBody, Alert } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";

interface UserProfile {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  image: string | null;
  role: string;
  createdAt: string;
}

interface NotificationSettings {
  emailOrderStatus: boolean;
  emailPromotion: boolean;
  smsOrderStatus: boolean;
  smsPromotion: boolean;
}

export default function ProfilePage() {
  const toast = useToast();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationSettings>({
    emailOrderStatus: true,
    emailPromotion: false,
    smsOrderStatus: true,
    smsPromotion: false,
  });
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  const [isPasswordSaving, setIsPasswordSaving] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current: "",
    new: "",
    confirm: "",
  });

  // 프로필 데이터 조회
  const fetchProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/profile");
      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "프로필을 불러오는데 실패했습니다.");
      }

      setProfile(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // 프로필 저장
  const handleProfileSave = async () => {
    if (!profile) return;

    setIsProfileSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          phone: profile.phone,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "프로필 저장에 실패했습니다.");
      }

      setProfile(data.data);
      toast.success("프로필이 저장되었습니다.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsProfileSaving(false);
    }
  };

  // 비밀번호 변경
  const handlePasswordChange = async () => {
    if (passwordForm.new !== passwordForm.confirm) {
      toast.error("새 비밀번호가 일치하지 않습니다.");
      return;
    }
    if (passwordForm.new.length < 8) {
      toast.warning("비밀번호는 8자 이상이어야 합니다.");
      return;
    }

    setIsPasswordSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.current,
          newPassword: passwordForm.new,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        throw new Error(data.error?.message || "비밀번호 변경에 실패했습니다.");
      }

      setPasswordForm({ current: "", new: "", confirm: "" });
      toast.success("비밀번호가 변경되었습니다.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "오류가 발생했습니다.");
    } finally {
      setIsPasswordSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">내 프로필</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">계정 정보 및 설정을 관리합니다</p>
        </div>
        <Card>
          <CardBody className="text-center py-12">
            <RefreshCw className="w-8 h-8 mx-auto text-gray-400 animate-spin mb-2" />
            <p className="text-gray-500 dark:text-gray-400">로딩 중...</p>
          </CardBody>
        </Card>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">내 프로필</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">계정 정보 및 설정을 관리합니다</p>
        </div>
        <Alert variant="error">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </Alert>
        <Button onClick={fetchProfile}>다시 시도</Button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">내 프로필</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">계정 정보 및 설정을 관리합니다</p>
      </div>

      {error && (
        <Alert variant="error">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </Alert>
      )}

      {/* 프로필 정보 */}
      {profile && (
        <Card>
          <CardBody>
            <div className="flex items-center gap-4 mb-6">
              <div className="w-20 h-20 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <User className="w-10 h-10 text-blue-600" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{profile.name}</h2>
                <p className="text-gray-500 dark:text-gray-400">{profile.email}</p>
                <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                  가입일: {new Date(profile.createdAt).toLocaleDateString("ko-KR")}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <User className="w-4 h-4 inline mr-1" />
                  이름
                </label>
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <Mail className="w-4 h-4 inline mr-1" />
                  이메일
                </label>
                <input
                  type="email"
                  value={profile.email}
                  disabled
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">이메일은 변경할 수 없습니다.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <Phone className="w-4 h-4 inline mr-1" />
                  연락처
                </label>
                <input
                  type="tel"
                  value={profile.phone || ""}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="010-0000-0000"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                />
              </div>

              <Button onClick={handleProfileSave} isLoading={isProfileSaving}>
                <Save className="w-4 h-4 mr-2" />
                프로필 저장
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* 비밀번호 변경 */}
      <Card>
        <CardBody>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            <Lock className="w-5 h-5 inline mr-2" />
            비밀번호 변경
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                현재 비밀번호
              </label>
              <input
                type="password"
                value={passwordForm.current}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, current: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                새 비밀번호
              </label>
              <input
                type="password"
                value={passwordForm.new}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, new: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">8자 이상 입력해주세요</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                새 비밀번호 확인
              </label>
              <input
                type="password"
                value={passwordForm.confirm}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirm: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              />
            </div>

            <Button
              variant="secondary"
              onClick={handlePasswordChange}
              isLoading={isPasswordSaving}
              disabled={!passwordForm.current || !passwordForm.new || !passwordForm.confirm}
            >
              비밀번호 변경
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* 알림 설정 */}
      <Card>
        <CardBody>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            <Bell className="w-5 h-5 inline mr-2" />
            알림 설정
          </h2>

          <div className="space-y-4">
            <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
              <h3 className="font-medium text-gray-900 dark:text-white mb-3">이메일 알림</h3>
              <div className="space-y-2">
                <label className="flex items-center justify-between">
                  <span className="text-sm text-gray-700 dark:text-gray-300">주문 상태 알림</span>
                  <input
                    type="checkbox"
                    checked={notifications.emailOrderStatus}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        emailOrderStatus: e.target.checked,
                      })
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-sm text-gray-700 dark:text-gray-300">프로모션/이벤트</span>
                  <input
                    type="checkbox"
                    checked={notifications.emailPromotion}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        emailPromotion: e.target.checked,
                      })
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
                  />
                </label>
              </div>
            </div>

            <div>
              <h3 className="font-medium text-gray-900 dark:text-white mb-3">SMS 알림</h3>
              <div className="space-y-2">
                <label className="flex items-center justify-between">
                  <span className="text-sm text-gray-700 dark:text-gray-300">주문 상태 알림</span>
                  <input
                    type="checkbox"
                    checked={notifications.smsOrderStatus}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        smsOrderStatus: e.target.checked,
                      })
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-sm text-gray-700 dark:text-gray-300">프로모션/이벤트</span>
                  <input
                    type="checkbox"
                    checked={notifications.smsPromotion}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        smsPromotion: e.target.checked,
                      })
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 dark:border-gray-600 rounded"
                  />
                </label>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* 계정 보안 */}
      <Card>
        <CardBody>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            <Shield className="w-5 h-5 inline mr-2" />
            계정 보안
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div>
                <p className="font-medium text-gray-900 dark:text-white">2단계 인증</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  추가 보안을 위해 2단계 인증을 활성화하세요
                </p>
              </div>
              <Button variant="secondary" size="sm">
                설정
              </Button>
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div>
                <p className="font-medium text-gray-900 dark:text-white">로그인 기록</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  최근 로그인 활동을 확인하세요
                </p>
              </div>
              <Button variant="secondary" size="sm">
                보기
              </Button>
            </div>

            <div className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <div>
                <p className="font-medium text-red-700 dark:text-red-400">계정 삭제</p>
                <p className="text-sm text-red-500 dark:text-red-400">
                  계정과 모든 데이터가 영구적으로 삭제됩니다
                </p>
              </div>
              <Button variant="secondary" size="sm" className="text-red-600 hover:text-red-700">
                삭제
              </Button>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
