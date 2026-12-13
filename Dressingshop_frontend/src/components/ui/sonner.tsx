import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/context/ThemeContext";

export const Toaster = () => {
  const { isDark } = useTheme();
  return (
    <Sonner
      theme={isDark ? "dark" : "light"}
      position="top-center"
      offset={88}
      toastOptions={{
        classNames: {
          toast: "!rounded-2xl !border-border !bg-card !text-foreground !shadow-2xl !font-sans",
          description: "!text-muted-foreground",
          actionButton: "!rounded-full !bg-foreground !text-background !font-semibold",
        },
      }}
    />
  );
};
