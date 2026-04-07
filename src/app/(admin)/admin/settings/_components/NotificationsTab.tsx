"use client";

import { Mail } from "lucide-react";
import { Card, CardBody } from "@/components/ui";

export interface NotificationSettings {
  emailNewOrder: boolean;
  emailPaymentReceived: boolean;
  emailShipmentUpdate: boolean;
  emailDailyReport: boolean;
  slackEnabled: boolean;
  slackWebhook: string;
  telegramEnabled: boolean;
  telegramBotToken: string;
  telegramChatId: string;
}

interface NotificationsTabProps {
  notifications: NotificationSettings;
  setNotifications: (value: NotificationSettings) => void;
}

export function NotificationsTab({ notifications, setNotifications }: NotificationsTabProps) {
  return (
    <div className="space-y-6">
      <Card>
        <CardBody>
          <h2 className="text-lg font-semibold text-gray-900 mb-6">
            <Mail className="w-5 h-5 inline mr-2" />
            이메일 알림
          </h2>

          <div className="space-y-4">
            {[
              { key: "emailNewOrder", label: "신규 주문 알림" },
              { key: "emailPaymentReceived", label: "결제 완료 알림" },
              { key: "emailShipmentUpdate", label: "배송 상태 변경 알림" },
              { key: "emailDailyReport", label: "일일 리포트 수신" },
            ].map((item) => (
              <label key={item.key} className="flex items-center justify-between">
                <span className="text-sm text-gray-700">{item.label}</span>
                <input
                  type="checkbox"
                  checked={notifications[item.key as keyof NotificationSettings] as boolean}
                  onChange={(e) =>
                    setNotifications({
                      ...notifications,
                      [item.key]: e.target.checked,
                    })
                  }
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
              </label>
            ))}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Slack 연동</h2>

          <div className="space-y-4">
            <label className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Slack 알림 활성화</span>
              <input
                type="checkbox"
                checked={notifications.slackEnabled}
                onChange={(e) =>
                  setNotifications({
                    ...notifications,
                    slackEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
            </label>

            {notifications.slackEnabled && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Webhook URL
                </label>
                <input
                  type="text"
                  value={notifications.slackWebhook}
                  onChange={(e) =>
                    setNotifications({
                      ...notifications,
                      slackWebhook: e.target.value,
                    })
                  }
                  placeholder="https://hooks.slack.com/services/..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Telegram 연동</h2>

          <div className="space-y-4">
            <label className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Telegram 알림 활성화</span>
              <input
                type="checkbox"
                checked={notifications.telegramEnabled}
                onChange={(e) =>
                  setNotifications({
                    ...notifications,
                    telegramEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
            </label>

            {notifications.telegramEnabled && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Bot Token
                  </label>
                  <input
                    type="text"
                    value={notifications.telegramBotToken}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        telegramBotToken: e.target.value,
                      })
                    }
                    placeholder="123456789:ABC..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Chat ID
                  </label>
                  <input
                    type="text"
                    value={notifications.telegramChatId}
                    onChange={(e) =>
                      setNotifications({
                        ...notifications,
                        telegramChatId: e.target.value,
                      })
                    }
                    placeholder="-1001234567890"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </>
            )}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
