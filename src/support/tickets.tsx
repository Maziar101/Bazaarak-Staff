import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/components/icon";
import { Label, styles } from "@/components/ui";
import { s } from "@/courier/shared";
import { lightColors as colors } from "@/theme/colors";
import { Avatar, Badge, Choices, Detail, Locked, u } from "./common";

// Static review content from approved screens 11 and 12. This module has no
// transport. Neither admin access nor an agent ticket endpoint is confirmed.
const samples = [
  ["۲۰۸۶", "پیگیری ارسال سفارش", "سارا مرادی", "در حال بررسی"],
  ["۲۰۸۵", "تغییر نشانی دریافت", "الهام رحیمی", "باز"],
  ["۲۰۸۴", "کسری اقلام سفارش", "محمد احمدی", "باز"],
  ["۲۰۸۳", "زمان آماده‌سازی سفارش", "نیما رستمی", "حل شده"],
  ["۲۰۸۲", "پرسش دربارهٔ هزینهٔ ارسال", "رضا قاسمی", "بسته"],
  ["۲۰۸۱", "تأخیر در تحویل", "علی رضایی", "حل شده"],
] as const;
const messages = [
  [false, "سلام، می‌شه وضعیت سفارش ۱۰۴۸ رو بررسی کنید؟"],
  [true, "سلام سارا جان، حتماً. سفارشتون در مارکت نارنج در حال آماده‌سازیه."],
  [
    true,
    "بعد از تحویل به پیک، می‌تونید وضعیت ارسال رو از بخش سفارش‌ها ببینید.",
  ],
  [false, "ممنون، پس از همون‌جا پیگیری می‌کنم."],
  [true, "خواهش می‌کنم. روز خوبی داشته باشید."],
] as const;

function Conversation({ close }: { close: () => void }) {
  const [number, subject, name, status] = samples[0];
  return (
    <Detail
      title={"تیکت " + number}
      close={close}
      tag={<Badge text={status} tone="amber" />}
      footer={
        <View style={[s.row, local.footer]}>
          <View
            style={[s.row, s.flex, local.composer]}
            accessibilityState={{ disabled: true }}
          >
            <Icon name="Lock" size={16} color={colors.muted} />
            <Label style={s.small}>ارسال پیام غیرفعال است</Label>
          </View>
          <Pressable
            disabled
            accessibilityState={{ disabled: true }}
            accessibilityRole="button"
            accessibilityLabel="ارسال پیام"
            style={local.send}
          >
            <Icon name="ArrowLeft" color={colors.muted} />
          </Pressable>
        </View>
      }
    >
      <View style={s.row}>
        <Avatar name={name} />
        <View style={s.flex}>
          <Label style={s.section}>{subject}</Label>
          <Label style={s.small}>{name}</Label>
        </View>
      </View>
      <Locked>گفت‌وگوی نمونه است. دسترسی به تیکت واقعی تأیید نشده است.</Locked>
      <View style={s.row}>
        {["تغییر وضعیت", "تغییر اولویت"].map((action) => (
          <Pressable
            key={action}
            accessibilityRole="button"
            accessibilityState={{ disabled: true }}
            disabled
            style={[s.flex, s.row, local.control]}
          >
            <Icon name="Lock" size={14} color={colors.muted} />
            <Label style={s.small}>{action}</Label>
          </Pressable>
        ))}
      </View>
      {messages.map(([agent, body], index) => (
        <View
          key={index}
          style={[
            local.thread,
            { alignSelf: agent ? "flex-start" : "flex-end" },
          ]}
        >
          {(index === 0 || messages[index - 1][0] !== agent) && (
            <Label style={[s.small, { textAlign: agent ? "right" : "left" }]}>
              {agent ? "پشتیبانی" : name}
            </Label>
          )}
          <View style={[local.bubble, agent ? local.agent : local.customer]}>
            <Label style={{ color: agent ? "white" : colors.text }}>
              {body}
            </Label>
          </View>
        </View>
      ))}
    </Detail>
  );
}

const filters = ["همه", "باز", "در حال بررسی"] as const;
export function Tickets() {
  const [filter, choose] = useState<(typeof filters)[number]>("همه");
  const [preview, show] = useState(false);
  return (
    <>
      <View style={s.row}>
        <Label style={[s.title, s.flex]}>تیکت‌ها</Label>
        <Badge text="پیش‌نمایش" tone="amber" />
      </View>
      <Locked>
        این تیکت‌ها نمونه‌اند. دسترسی پشتیبانی به تیکت‌های واقعی تأیید نشده است.
      </Locked>
      <Choices options={filters} selected={filter} change={choose} />
      <View style={[styles.card, u.list]}>
        {samples
          .filter((row) => filter === "همه" || row[3] === filter)
          .map(([id, title, name, status], i) => {
            const available = id === samples[0][0];
            return (
              <Pressable
                key={id}
                disabled={!available}
                accessibilityRole={available ? "button" : undefined}
                accessibilityLabel={
                  available ? "مشاهده گفت‌وگوی نمونه" : undefined
                }
                style={[s.row, u.line, i > 0 && u.rule]}
                onPress={() => show(true)}
              >
                <Avatar name={name} index={i} />
                <View style={s.flex}>
                  <Label style={s.strong} numberOfLines={2}>
                    {title}
                  </Label>
                  <Label style={s.small}>{name + " · تیکت " + id}</Label>
                  {available && (
                    <Label style={styles.link}>گفت‌وگوی نمونه</Label>
                  )}
                </View>
                <Badge
                  text={status}
                  tone={
                    status === "باز"
                      ? "blue"
                      : status === "حل شده"
                        ? "green"
                        : status === "بسته"
                          ? "gray"
                          : "amber"
                  }
                />
              </Pressable>
            );
          })}
      </View>
      {preview && <Conversation close={() => show(false)} />}
    </>
  );
}
const local = StyleSheet.create({
  thread: { maxWidth: "86%", gap: 4 },
  bubble: { paddingHorizontal: 15, paddingVertical: 12, borderRadius: 17 },
  customer: {
    backgroundColor: colors.surfaceSecondary,
    borderBottomLeftRadius: 5,
  },
  agent: { backgroundColor: "#29292c", borderBottomRightRadius: 5 },
  control: {
    justifyContent: "center",
    minHeight: 44,
    borderColor: colors.divider,
    borderWidth: 1,
    borderRadius: 22,
  },
  composer: {
    minHeight: 48,
    paddingHorizontal: 14,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 24,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSecondary,
  },
  footer: { padding: 14, maxWidth: 510, alignSelf: "center", width: "100%" },
});
