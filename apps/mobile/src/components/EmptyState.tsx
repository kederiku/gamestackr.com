import type { LucideIcon } from "lucide-react-native";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <View className="items-center justify-center px-8 py-16">
      <View className="mb-4 h-20 w-20 items-center justify-center rounded-full bg-bg-elevated">
        <Icon size={36} color="#a3a3a3" strokeWidth={1.5} />
      </View>
      <Text className="text-center font-semibold text-lg text-text">{title}</Text>
      {description ? (
        <Text className="mt-2 text-center text-sm text-text-muted">{description}</Text>
      ) : null}
      {action ? <View className="mt-6">{action}</View> : null}
    </View>
  );
}
