import { useLanguage } from "@/i18n/provider";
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
  ["sampleId1", "trackOrder", "sara", "underReview"],
  ["sampleId2", "changeAddress", "elham", "open"],
  ["sampleId3", "missingItems", "mohammad", "open"],
  ["sampleId4", "prepTime", "nima", "resolved"],
  ["sampleId5", "shippingCost", "reza", "closed"],
  ["sampleId6", "lateDelivery", "ali", "resolved"],
] as const;
const messages = [
  [false, "sampleQuestion"],
  [true, "sampleReply"],
  [true, "sampleTracking"],
  [false, "sampleThanks"],
  [true, "sampleGoodbye"],
] as const;

function Conversation({ close }: { close: () => void }) {
  const { copy, align, end } = useLanguage();
  const [number, subject, name, status] = samples[0];
  return (
    <Detail
      title={copy.ticketPrefix + copy[number]}
      close={close}
      tag={<Badge text={copy[status]} tone="amber" />}
      footer={
        <View style={[s.row, local.footer]}>
          <View
            style={[s.row, s.flex, local.composer]}
            accessibilityState={{ disabled: true }}
          >
            <Icon name="Lock" size={16} color={colors.muted} />
            <Label style={s.small}>{copy.messagesDisabled}</Label>
          </View>
          <Pressable
            disabled
            accessibilityState={{ disabled: true }}
            accessibilityRole="button"
            accessibilityLabel={copy.sendMessage}
            style={local.send}
          >
            <Icon name="ArrowLeft" color={colors.muted} />
          </Pressable>
        </View>
      }
    >
      <View style={s.row}>
        <Avatar name={copy[name]} />
        <View style={s.flex}>
          <Label style={s.section}>{copy[subject]}</Label>
          <Label style={s.small}>{copy[name]}</Label>
        </View>
      </View>
      <Locked>{copy.sampleNotice}</Locked>
      <View style={s.row}>
        {[copy.changeStatus, copy.changePriority].map((action) => (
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
            <Label style={[s.small, { textAlign: agent ? align : end }]}>
              {agent ? copy.support : copy[name]}
            </Label>
          )}
          <View style={[local.bubble, agent ? local.agent : local.customer]}>
            <Label style={{ color: agent ? "white" : colors.text }}>
              {copy[body]}
            </Label>
          </View>
        </View>
      ))}
    </Detail>
  );
}

const filters = ["all", "open", "underReview"] as const;
export function Tickets() {
  const { copy } = useLanguage();
  const [filter, choose] = useState<(typeof filters)[number]>("all");
  const [preview, show] = useState(false);
  return (
    <>
      <View style={s.row}>
        <Label style={[s.title, s.flex]}>{copy.tickets}</Label>
        <Badge text={copy.preview} tone="amber" />
      </View>
      <Locked>{copy.previewNotice}</Locked>
      <Choices
        options={filters}
        label={(key) => copy[key]}
        selected={filter}
        change={choose}
      />
      <View style={[styles.card, u.list]}>
        {samples
          .filter((row) => filter === "all" || row[3] === filter)
          .map(([id, title, name, status], i) => {
            const available = id === samples[0][0];
            return (
              <Pressable
                key={id}
                disabled={!available}
                accessibilityRole={available ? "button" : undefined}
                accessibilityLabel={available ? copy.viewSample : undefined}
                style={[s.row, u.line, i > 0 && u.rule]}
                onPress={() => show(true)}
              >
                <Avatar name={copy[name]} index={i} />
                <View style={s.flex}>
                  <Label style={s.strong} numberOfLines={2}>
                    {copy[title]}
                  </Label>
                  <Label style={s.small}>
                    {copy[name] + copy.ticketSeparator + copy[id]}
                  </Label>
                  {available && (
                    <Label style={styles.link}>{copy.sampleConversation}</Label>
                  )}
                </View>
                <Badge
                  text={copy[status]}
                  tone={
                    status === "open"
                      ? "blue"
                      : status === "resolved"
                        ? "green"
                        : status === "closed"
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
    borderBottomEndRadius: 5,
  },
  agent: { backgroundColor: "#29292c", borderBottomStartRadius: 5 },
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
