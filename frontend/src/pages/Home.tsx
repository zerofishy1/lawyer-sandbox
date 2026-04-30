import { Link } from "react-router-dom";

import LegalUpdatesFeed from "../components/LegalUpdatesFeed";
import Seo from "../components/Seo";
import { useAuthStore } from "../store/authStore";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Legal Sandbox",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "Legal Sandbox помогает загружать, проверять и сопровождать юридические документы с управлением файлами и аналитикой рисков.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  featureList: [
    "Проверка документов",
    "Фильтрация и поиск по записям",
    "Управление вложенными файлами",
    "Ролевой доступ",
  ],
};

export default function Home() {
  const access = useAuthStore((s) => s.access);

  return (
    <div className="grid gap-8">
      <Seo
        title="Legal Sandbox | Проверка юридических документов"
        description="Публичная страница Legal Sandbox с описанием платформы, ключевыми возможностями и внешними обновлениями рынка."
        canonicalPath="/"
        structuredData={structuredData}
      />

      <header className="card p-8 overflow-hidden relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(91,140,255,0.18),_transparent_40%),radial-gradient(circle_at_bottom_left,_rgba(71,219,180,0.12),_transparent_35%)]" />
        <div className="relative grid md:grid-cols-[1.2fr_0.8fr] gap-8 items-center">
          <div>
            <p className="uppercase tracking-[0.24em] text-xs text-muted">SEO-ready legal workspace</p>
            <h1 className="text-4xl md:text-5xl font-bold mt-4 leading-tight">
              Платформа для проверки юридических документов и безопасной работы с файлами
            </h1>
            <p className="text-base text-muted mt-4 max-w-2xl leading-relaxed">
              Legal Sandbox объединяет управление документами, ролевой доступ, фильтры, файловые вложения и подключение внешних данных в единой рабочей среде.
            </p>
            <div className="flex flex-wrap gap-3 mt-6">
              <Link className="btn btn-primary" to={access ? "/dashboard" : "/login"}>
                {access ? "Открыть рабочую область" : "Войти в систему"}
              </Link>
              <Link className="btn" to="/features">
                Посмотреть возможности
              </Link>
            </div>
          </div>

          <figure className="card p-6 bg-[#13151c]">
            <img
              src="/favicon.svg"
              alt="Логотип Legal Sandbox"
              loading="lazy"
              decoding="async"
              className="w-20 h-20"
            />
            <figcaption className="mt-5 text-sm text-muted leading-relaxed">
              Публичные страницы индексируются, закрытые маршруты исключаются из поиска, а структурированные метаданные обновляются динамически.
            </figcaption>
          </figure>
        </div>
      </header>

      <section className="grid md:grid-cols-3 gap-4">
        <article className="card p-5">
          <h2 className="text-xl font-semibold">Индексируемый контент</h2>
          <p className="text-sm text-muted mt-2">
            Главная, возможности и описание платформы получают `title`, `description`, canonical, Open Graph и JSON-LD.
          </p>
        </article>
        <article className="card p-5">
          <h2 className="text-xl font-semibold">Закрытые разделы</h2>
          <p className="text-sm text-muted mt-2">
            Рабочая область, настройки, загрузка и песочница помечаются как `noindex` и исключаются через `robots.txt`.
          </p>
        </article>
        <article className="card p-5">
          <h2 className="text-xl font-semibold">Надежные интеграции</h2>
          <p className="text-sm text-muted mt-2">
            Внешние данные поступают через backend-адаптер с таймаутами, повторами, ограничением частоты запросов и резервным контентом.
          </p>
        </article>
      </section>

      <section className="card p-6">
        <h2 className="text-2xl font-semibold">Что делает платформу удобной</h2>
        <div className="grid md:grid-cols-2 gap-5 mt-5">
          <div>
            <h3 className="font-semibold">Техническое SEO</h3>
            <p className="text-sm text-muted mt-2 leading-relaxed">
              Добавлены `sitemap.xml`, `robots.txt`, canonical URL, Open Graph и корректная разметка заголовков для публичных страниц.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Производительность</h3>
            <p className="text-sm text-muted mt-2 leading-relaxed">
              Тяжелые разделы приложения загружаются лениво, а лишний запрос на обновление сессии не отправляется на чисто публичных маршрутах.
            </p>
          </div>
        </div>
      </section>

      <LegalUpdatesFeed />
    </div>
  );
}
