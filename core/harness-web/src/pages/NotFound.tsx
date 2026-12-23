import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { PublicLayout } from "../layout/PublicLayout";
import { ButtonLink } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";

export function NotFound() {
  const { t } = useTranslation();
  return (
    <PublicLayout>
      <Card>
        <CardHeader
          icon={Sparkles}
          color="orange"
          center
          title={t("notFound.title")}
          subtitle={t("notFound.text")}
        />
        <ButtonLink to="/" full>
          {t("notFound.home")}
        </ButtonLink>
      </Card>
    </PublicLayout>
  );
}
