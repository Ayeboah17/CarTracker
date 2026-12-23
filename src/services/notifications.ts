import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Vehicle } from '@/src/types/vehicle';
import { evaluateServiceInterval, normalizeIntervalConfig } from '@/src/utils/units';

const LEAD_DAYS = [30, 7, 0];

const DEFAULT_INTERVALS = [
  { key: 'oil_change', label: 'Oil Change', interval: 20000, intervalMonths: 12 },
];

export function configureNotificationHandler() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('maintenance-reminders', {
        name: 'Maintenance & Renewal Reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch (e) {
    console.warn('Notification permission check failed:', e);
    return false;
  }
}

interface ReminderTarget {
  vehicleName: string;
  title: string;
  dueDateIso: string; // YYYY-MM-DD
}

function collectReminderTargets(vehicles: Vehicle[]): ReminderTarget[] {
  const targets: ReminderTarget[] = [];

  for (const v of vehicles) {
    const vehicleName = `${v.year} ${v.make} ${v.model}`.trim();

    // 1. Document renewals from Glovebox
    if (v.glovebox?.insuranceExpiry) {
      targets.push({
        vehicleName,
        title: 'Insurance Renewal',
        dueDateIso: v.glovebox.insuranceExpiry,
      });
    }
    if (v.glovebox?.inspectionExpiry) {
      targets.push({
        vehicleName,
        title: 'MOT / Technical Inspection',
        dueDateIso: v.glovebox.inspectionExpiry,
      });
    }
    if (v.glovebox?.registrationExpiry) {
      targets.push({
        vehicleName,
        title: 'Registration Renewal',
        dueDateIso: v.glovebox.registrationExpiry,
      });
    }

    // 2. Date-based service intervals
    const allIntervals = [
      ...DEFAULT_INTERVALS,
      ...(v.customServices || []).map((s) => ({
        key: s.key,
        label: s.label,
        interval: s.interval,
        intervalMonths: s.intervalMonths,
      })),
    ];

    for (const item of allIntervals) {
      const cfg = normalizeIntervalConfig(
        v.customIntervals?.[item.key],
        item.interval,
        item.intervalMonths,
      );
      if (!cfg.months) continue;
      const status = evaluateServiceInterval(
        item.key,
        item.label,
        cfg,
        v.mileage,
        v.serviceStatus || {},
        v.logs || [],
      );
      if (status.nextDueDate) {
        targets.push({
          vehicleName,
          title: item.label,
          dueDateIso: status.nextDueDate,
        });
      }
    }
  }

  return targets;
}

export async function syncMaintenanceNotifications(
  vehicles: Vehicle[],
  enabled: boolean,
): Promise<number> {
  if (Platform.OS === 'web') return 0;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!enabled) return 0;

    const granted = await requestNotificationPermissions();
    if (!granted) return 0;

    const targets = collectReminderTargets(vehicles);
    const now = Date.now();
    let scheduledCount = 0;

    for (const target of targets) {
      if (!/^\d{4}-\d{2}-\d{2}/.test(target.dueDateIso)) continue;
      const dueDate = new Date(`${target.dueDateIso.slice(0, 10)}T09:00:00`);
      if (isNaN(dueDate.getTime())) continue;

      for (const leadDays of LEAD_DAYS) {
        const triggerDate = new Date(dueDate.getTime() - leadDays * 24 * 60 * 60 * 1000);
        if (triggerDate.getTime() <= now + 60 * 1000) continue;

        const body =
          leadDays === 0
            ? `${target.title} for your ${target.vehicleName} is due today.`
            : `${target.title} for your ${target.vehicleName} is due in ${leadDays} days (${target.dueDateIso}).`;

        await Notifications.scheduleNotificationAsync({
          content: {
            title: `CarTracker Reminder: ${target.title}`,
            body,
            data: { vehicleName: target.vehicleName, title: target.title },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
          },
        });
        scheduledCount++;
      }
    }

    return scheduledCount;
  } catch (e) {
    console.warn('Failed to sync notifications:', e);
    return 0;
  }
}
