import { useTranslation } from "react-i18next";
import { returnTimeISO, vietnamInput } from "../checkoutRules";
import VietnamDateTimeField, { pickerDayLabel } from "./VietnamDateTimeField";

export default function ReturnTimeField({ value, onChange, startDate, disabled = false }: {
  value: string;
  onChange: (value: string) => void;
  startDate: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const minimum = vietnamInput(startDate);
  const key = "mobile:inspection.timePicker.";

  return <VietnamDateTimeField
    label={t("mobile:inspection.design.returnTime")}
    title={t(`${key}title`)}
    dateLabel={t(`${key}chooseDate`)}
    timeLabel={t(`${key}chooseTime`)}
    hint={t(`${key}range`, { date: pickerDayLabel(minimum), time: minimum.slice(11, 16) })}
    minimum={minimum}
    value={value}
    onChange={onChange}
    disabled={disabled}
    showCurrentTime
    validate={selected => { returnTimeISO(selected, startDate); }}
  />;
}
