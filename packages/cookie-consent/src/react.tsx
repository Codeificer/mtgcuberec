"use client";

import {
  useCallback,
  useEffect,
  useState,
  type ButtonHTMLAttributes,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  createDefaultConsent,
  readConsent,
  requestConsentSettings,
  saveConsentAndClearDenied,
  type ConsentMethod,
  type ConsentPreferences,
  type ConsentSiteConfig,
  type OptionalConsentCategory,
} from "./index";

type OptionalConsentChoices = Pick<ConsentPreferences, OptionalConsentCategory>;

export interface ConsentManagerRenderProps {
  preferences: ConsentPreferences;
  setPreferences: Dispatch<SetStateAction<ConsentPreferences>>;
  visible: boolean;
  showDetails: boolean;
  setShowDetails: Dispatch<SetStateAction<boolean>>;
  save: (
    choices: OptionalConsentChoices,
    method: ConsentMethod,
  ) => ConsentPreferences;
}

export interface ConsentManagerProps {
  config: ConsentSiteConfig;
  children: (state: ConsentManagerRenderProps) => ReactNode;
  onSaved?: (
    preferences: ConsentPreferences,
    previous: ConsentPreferences,
  ) => void;
}

/**
 * Shared consent interaction state. Sites supply their own catalog, copy, and
 * styled presentation through the render prop.
 */
export function ConsentManager({
  config,
  children,
  onSaved,
}: ConsentManagerProps) {
  const [preferences, setPreferences] = useState<ConsentPreferences>(() =>
    createDefaultConsent(config),
  );
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const result = readConsent(config);
    setPreferences(result.preferences);
    setVisible(!result.hasDecision);

    const openSettings = () => {
      setPreferences(readConsent(config).preferences);
      setShowDetails(true);
      setVisible(true);
    };
    window.addEventListener(config.openSettingsEventName, openSettings);
    return () =>
      window.removeEventListener(config.openSettingsEventName, openSettings);
  }, [config]);

  const save = useCallback(
    (choices: OptionalConsentChoices, method: ConsentMethod) => {
      const previous = readConsent(config).preferences;
      const saved = saveConsentAndClearDenied(config, choices, { method });
      setPreferences(saved);
      setVisible(false);
      setShowDetails(false);
      onSaved?.(saved, previous);
      return saved;
    },
    [config, onSaved],
  );

  return children({
    preferences,
    setPreferences,
    visible,
    showDetails,
    setShowDetails,
    save,
  });
}

export interface ConsentSettingsButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "type"
> {
  config: ConsentSiteConfig;
  type?: "button";
}

/** A shared, style-neutral control that reopens the owning site's manager. */
export function ConsentSettingsButton({
  config,
  onClick,
  type = "button",
  children = "Cookie settings",
  ...props
}: ConsentSettingsButtonProps) {
  return (
    <button
      {...props}
      type={type}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) requestConsentSettings(config);
      }}
    >
      {children}
    </button>
  );
}
