import { useState } from "react";
import { Link } from "react-router-dom";
import type {
  Challenge,
  CollaborativeList,
  LocalEvent,
  Question,
} from "@shared/types";
import { useApp } from "@/context/AppContext";
import { api } from "@/lib/api";
import { useAsync } from "@/lib/hooks";
import { dateTime } from "@/lib/format";
import {
  Avatar,
  Button,
  EmptyState,
  Field,
  Icon,
  PageHeader,
  Sheet,
  Skeleton,
} from "@/components/ui";

type Tab = "listes" | "defis" | "evenements" | "questions";

const TABS: { key: Tab; label: string }[] = [
  { key: "listes", label: "Listes" },
  { key: "defis", label: "Défis" },
  { key: "evenements", label: "Événements" },
  { key: "questions", label: "Questions" },
];

function EventCard({
  event,
  onToggle,
  busy,
}: {
  event: LocalEvent;
  onToggle: () => void;
  busy: boolean;
}) {
  return (
    <article className="overflow-hidden rounded-[1.3rem] bg-white ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
      {event.photo ? (
        <img src={event.photo} alt={event.title} loading="lazy" className="h-28 w-full object-cover" />
      ) : null}
      <div className="space-y-1 p-3">
        <p className="text-[0.82rem] font-bold">{event.title}</p>
        <p className="text-[0.62rem] text-muted">
          {dateTime(event.startsAt)} · {event.address}
        </p>
        <p className="text-[0.7rem] leading-relaxed text-muted">{event.description}</p>
        {event.restaurantSlug ? (
          <Link to={`/restaurant/${event.restaurantSlug}`} className="text-[0.66rem] font-semibold text-jade">
            {event.restaurantName}
          </Link>
        ) : null}
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="text-[0.62rem] text-muted">
            {event.attendees} participant{event.attendees > 1 ? "s" : ""}
          </span>
          <Button variant={event.attending ? "soft" : "primary"} className="btn-sm" disabled={busy} onClick={onToggle}>
            {event.attending ? "Je n'y vais plus" : "Je participe"}
          </Button>
        </div>
      </div>
    </article>
  );
}

function ChallengeCard({
  challenge,
  onToggle,
  busy,
}: {
  challenge: Challenge;
  onToggle: () => void;
  busy: boolean;
}) {
  return (
    <article className="flex gap-2.5 rounded-[1.3rem] bg-white p-2.5 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
      {challenge.photo ? (
        <img src={challenge.photo} alt={challenge.title} loading="lazy" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="text-[0.82rem] font-bold">{challenge.title}</p>
        <p className="line-clamp-2 text-[0.68rem] leading-snug text-muted">{challenge.description}</p>
        <p className="mt-0.5 text-[0.6rem] text-muted">
          Objectif : {challenge.goal} · {challenge.participants} participant
          {challenge.participants > 1 ? "s" : ""}
        </p>
        <Button variant={challenge.joined ? "soft" : "primary"} className="btn-sm mt-1" disabled={busy} onClick={onToggle}>
          {challenge.joined ? "Quitter le défi" : "Rejoindre le défi"}
        </Button>
      </div>
    </article>
  );
}

export default function Experiences() {
  const { me, toast } = useApp();
  const [tab, setTab] = useState<Tab>("listes");
  const [busy, setBusy] = useState<string | null>(null);

  const listsState = useAsync(
    () => (me ? api.lists() : Promise.resolve({ lists: [], invitations: [] })),
    [me?.user.id],
  );
  const challengesState = useAsync(() => api.challenges(), []);
  const eventsState = useAsync(() => api.events(), []);
  const questionsState = useAsync(() => api.questions({ limit: 40 }), []);
  const restaurantsState = useAsync(() => api.restaurants({}), []);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [firstRestaurant, setFirstRestaurant] = useState("");
  const [activeList, setActiveList] = useState<CollaborativeList | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [inviteEmails, setInviteEmails] = useState("");
  const [addRestaurant, setAddRestaurant] = useState("");

  const [questionRestaurant, setQuestionRestaurant] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [answers, setAnswers] = useState<Record<number, string>>({});

  const restaurants = restaurantsState.data?.restaurants ?? [];
  const lists = listsState.data?.lists ?? [];
  const invitations = listsState.data?.invitations ?? [];
  const challenges = challengesState.data?.challenges ?? [];
  const events = eventsState.data?.events ?? [];
  const questions = questionsState.data?.questions ?? [];

  const run = async (key: string, action: () => Promise<unknown>, message: string) => {
    setBusy(key);
    try {
      await action();
      toast(message, "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Action impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  const openList = async (id: number) => {
    setListOpen(true);
    setActiveList(null);
    try {
      const result = await api.list(id);
      setActiveList(result.list);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Liste indisponible.", "error");
      setListOpen(false);
    }
  };

  const createList = async () => {
    if (!me) {
      toast("Connectez-vous pour créer une liste.", "error");
      return;
    }
    if (title.trim().length < 3) {
      toast("Donnez un titre à votre liste.", "error");
      return;
    }
    setBusy("create-list");
    try {
      const result = await api.createList({
        title: title.trim(),
        description: description.trim(),
        restaurantSlug: firstRestaurant || undefined,
      });
      setTitle("");
      setDescription("");
      setFirstRestaurant("");
      setCreateOpen(false);
      listsState.reload();
      setActiveList(result.list);
      setListOpen(true);
      toast("Liste créée.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Création impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  const invite = async () => {
    if (!activeList) return;
    if (!inviteEmails.trim()) return;
    setBusy("invite");
    try {
      const result = await api.inviteList(activeList.id, inviteEmails);
      setActiveList(result.list);
      setInviteEmails("");
      listsState.reload();
      toast("Invitation envoyée.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Invitation impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  const addToList = async () => {
    if (!activeList || !addRestaurant) return;
    setBusy("add-item");
    try {
      const result = await api.addListItem(activeList.id, addRestaurant);
      setActiveList(result.list);
      setAddRestaurant("");
      listsState.reload();
      toast("Adresse ajoutée à la liste.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Ajout impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  const ask = async () => {
    if (!me) {
      toast("Connectez-vous pour poser une question.", "error");
      return;
    }
    if (!questionRestaurant || questionText.trim().length < 5) {
      toast("Choisissez un restaurant et précisez votre question.", "error");
      return;
    }
    setBusy("ask");
    try {
      await api.askQuestion({ restaurantSlug: questionRestaurant, text: questionText.trim() });
      setQuestionText("");
      questionsState.reload();
      toast("Question publiée.", "success");
    } catch (error) {
      toast(error instanceof Error ? error.message : "Publication impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  const answer = async (question: Question) => {
    const value = (answers[question.id] ?? "").trim();
    if (!value) return;
    setBusy(`answer-${question.id}`);
    try {
      await api.answerQuestion(question.id, value);
      setAnswers((current) => ({ ...current, [question.id]: "" }));
      questionsState.reload();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Réponse impossible.", "error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="screen">
      <PageHeader title="Expériences" subtitle="Listes, défis, événements et questions" />

      <div className="screen-pad space-y-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          {TABS.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={`chip ${tab === entry.key ? "chip-active" : ""}`}
              onClick={() => setTab(entry.key)}
            >
              {entry.label}
            </button>
          ))}
        </div>

        {tab === "listes" ? (
          <div className="space-y-3">
            {!me ? (
              <EmptyState
                icon="users"
                title="Connectez-vous pour vos listes"
                description="Créez des listes avec vos amis, invitez-les et votez pour vos adresses préférées."
                action={<Link to="/connexion" className="btn btn-primary">Se connecter</Link>}
              />
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[0.9rem] font-bold">Mes listes</p>
                    <p className="text-[0.64rem] text-muted">Décidez ensemble où manger.</p>
                  </div>
                  <Button className="btn-sm" onClick={() => setCreateOpen(true)}>
                    <Icon name="plus" size={13} /> Créer
                  </Button>
                </div>

                {invitations.length ? (
                  <div className="card space-y-2">
                    <p className="text-[0.82rem] font-bold">Invitations</p>
                    {invitations.map((list) => (
                      <div key={list.id} className="flex items-center justify-between gap-2 rounded-xl bg-sand p-2 dark:bg-night/50">
                        <div className="min-w-0">
                          <p className="truncate text-[0.74rem] font-semibold">{list.title}</p>
                          <p className="text-[0.6rem] text-muted">{list.ownerName} vous invite</p>
                        </div>
                        <Button
                          variant="soft"
                          className="btn-sm"
                          disabled={busy === `join-${list.id}`}
                          onClick={() =>
                            void run(
                              `join-${list.id}`,
                              async () => {
                                await api.joinList(list.id);
                                listsState.reload();
                              },
                              "Vous avez rejoint la liste.",
                            )
                          }
                        >
                          Rejoindre
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : null}

                {listsState.loading ? (
                  [0, 1].map((index) => <Skeleton key={index} className="h-20 w-full" />)
                ) : lists.length ? (
                  lists.map((list) => (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => void openList(list.id)}
                      className="flex w-full gap-2.5 rounded-[1.3rem] bg-white p-2.5 text-left ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                    >
                      <img
                        src={list.cover ?? "/images/spot-1.jpg"}
                        alt={list.title}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.82rem] font-bold">{list.title}</p>
                        <p className="line-clamp-1 text-[0.66rem] text-muted">{list.description}</p>
                        <p className="mt-0.5 text-[0.6rem] text-muted">
                          {list.memberCount} membre{list.memberCount > 1 ? "s" : ""} · {list.itemCount}{" "}
                          adresse{list.itemCount > 1 ? "s" : ""}
                        </p>
                      </div>
                      <Icon name="right" size={15} className="self-center text-muted" />
                    </button>
                  ))
                ) : (
                  <EmptyState
                    icon="users"
                    title="Aucune liste pour le moment"
                    description="Créez votre première liste collaborative et invitez vos amis."
                    action={<Button onClick={() => setCreateOpen(true)}>Créer une liste</Button>}
                  />
                )}
              </>
            )}
          </div>
        ) : null}

        {tab === "defis" ? (
          <div className="space-y-2">
            <p className="text-[0.9rem] font-bold">Défis culinaires</p>
            <p className="-mt-1 text-[0.66rem] text-muted">
              Des objectifs proposés par la communauté, sans classement payant.
            </p>
            {challengesState.loading ? (
              [0, 1].map((index) => <Skeleton key={index} className="h-24 w-full" />)
            ) : challenges.length ? (
              challenges.map((challenge) => (
                <ChallengeCard
                  key={challenge.id}
                  challenge={challenge}
                  busy={busy === `challenge-${challenge.id}`}
                  onToggle={() =>
                    void run(
                      `challenge-${challenge.id}`,
                      async () => {
                        await api.joinChallenge(challenge.id);
                        challengesState.reload();
                      },
                      "Défi mis à jour.",
                    )
                  }
                />
              ))
            ) : (
              <EmptyState icon="sparkles" title="Aucun défi en cours" />
            )}
          </div>
        ) : null}

        {tab === "evenements" ? (
          <div className="space-y-2">
            <p className="text-[0.9rem] font-bold">Événements locaux</p>
            <p className="-mt-1 text-[0.66rem] text-muted">
              Rencontres, dégustations et ateliers à Antananarivo.
            </p>
            {eventsState.loading ? (
              [0, 1].map((index) => <Skeleton key={index} className="h-32 w-full" />)
            ) : events.length ? (
              events.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  busy={busy === `event-${event.id}`}
                  onToggle={() =>
                    void run(
                      `event-${event.id}`,
                      async () => {
                        await api.attendEvent(event.id);
                        eventsState.reload();
                      },
                      "Participation mise à jour.",
                    )
                  }
                />
              ))
            ) : (
              <EmptyState icon="compass" title="Aucun événement à venir" />
            )}
          </div>
        ) : null}

        {tab === "questions" ? (
          <div className="space-y-2">
            <div className="card space-y-2">
              <p className="text-[0.88rem] font-bold">Poser une question</p>
              <Field label="Restaurant">
                <select
                  value={questionRestaurant}
                  onChange={(event) => setQuestionRestaurant(event.target.value)}
                  className="field-input"
                >
                  <option value="">Choisir un restaurant</option>
                  {restaurants.map((restaurant) => (
                    <option key={restaurant.id} value={restaurant.slug}>
                      {restaurant.name}
                    </option>
                  ))}
                </select>
              </Field>
              <textarea
                value={questionText}
                onChange={(event) => setQuestionText(event.target.value)}
                rows={2}
                placeholder="Réservation, options sans piment, accès, horaires..."
                className="field-input resize-none"
              />
              <Button className="w-full" disabled={busy === "ask"} onClick={() => void ask()}>
                {busy === "ask" ? "Publication..." : "Publier la question"}
              </Button>
            </div>

            {questionsState.loading ? (
              [0, 1].map((index) => <Skeleton key={index} className="h-24 w-full" />)
            ) : questions.length ? (
              questions.map((question) => (
                <article
                  key={question.id}
                  className="rounded-[1.2rem] bg-white p-3 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10"
                >
                  <div className="flex items-center gap-2">
                    <Avatar name={question.userName} size={28} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.72rem] font-semibold">{question.userName}</p>
                      <p className="text-[0.6rem] text-muted">
                        {question.restaurantName} · {dateTime(question.createdAt)}
                      </p>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[0.76rem] leading-snug">{question.text}</p>
                  <div className="mt-2 space-y-1.5 border-t border-black/5 pt-2 dark:border-white/10">
                    {question.answers.map((answer) => (
                      <div key={answer.id} className="rounded-xl bg-black/[0.04] px-2.5 py-1.5 dark:bg-white/[0.06]">
                        <p className="text-[0.62rem] font-semibold">
                          {answer.userName} <span className="font-normal text-muted">· {dateTime(answer.createdAt)}</span>
                        </p>
                        <p className="text-[0.72rem] leading-snug">{answer.text}</p>
                      </div>
                    ))}
                    {me ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          value={answers[question.id] ?? ""}
                          onChange={(event) =>
                            setAnswers((current) => ({ ...current, [question.id]: event.target.value }))
                          }
                          placeholder="Répondre..."
                          className="field-input !py-1.5 !text-[0.74rem]"
                        />
                        <button
                          type="button"
                          className="icon-btn !h-8 !w-8"
                          aria-label="Envoyer la réponse"
                          disabled={busy === `answer-${question.id}`}
                          onClick={() => void answer(question)}
                        >
                          <Icon name="arrow-right" size={14} />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </article>
              ))
            ) : (
              <EmptyState icon="users" title="Aucune question" description="Soyez le premier à demander." />
            )}
          </div>
        ) : null}

        <p className="pb-2 text-center text-[0.62rem] leading-relaxed text-muted">
          Les listes, défis et événements sont modérés. Aucun contenu sponsorisé ne modifie les notes
          ni les résultats organiques.
        </p>
      </div>

      <Sheet
        open={createOpen}
        title="Nouvelle liste collaborative"
        onClose={() => setCreateOpen(false)}
        footer={
          <Button className="w-full" disabled={busy === "create-list"} onClick={() => void createList()}>
            {busy === "create-list" ? "Création..." : "Créer la liste"}
          </Button>
        }
      >
        <Field label="Titre">
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="field-input" placeholder="Ex : Vendredi entre amis" />
        </Field>
        <Field label="Description">
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} className="field-input resize-none" placeholder="Le thème de la liste..." />
        </Field>
        <Field label="Première adresse (optionnel)">
          <select value={firstRestaurant} onChange={(event) => setFirstRestaurant(event.target.value)} className="field-input">
            <option value="">Aucune pour le moment</option>
            {restaurants.map((restaurant) => (
              <option key={restaurant.id} value={restaurant.slug}>
                {restaurant.name}
              </option>
            ))}
          </select>
        </Field>
      </Sheet>

      <Sheet
        open={listOpen}
        title={activeList?.title ?? "Liste"}
        onClose={() => setListOpen(false)}
        footer={
          activeList ? (
            <div className="space-y-2">
              <div className="flex gap-1.5">
                <input
                  value={inviteEmails}
                  onChange={(event) => setInviteEmails(event.target.value)}
                  placeholder="Inviter par e-mail (séparés par virgule)"
                  className="field-input !py-2 !text-[0.72rem]"
                />
                <Button variant="soft" className="btn-sm" disabled={busy === "invite"} onClick={() => void invite()}>
                  Inviter
                </Button>
              </div>
              <div className="flex gap-1.5">
                <select value={addRestaurant} onChange={(event) => setAddRestaurant(event.target.value)} className="field-input !py-2 !text-[0.72rem]">
                  <option value="">Ajouter une adresse...</option>
                  {restaurants
                    .filter((restaurant) => !activeList.items.some((item) => item.restaurantId === restaurant.id))
                    .map((restaurant) => (
                      <option key={restaurant.id} value={restaurant.slug}>
                        {restaurant.name}
                      </option>
                    ))}
                </select>
                <Button variant="soft" className="btn-sm" disabled={!addRestaurant || busy === "add-item"} onClick={() => void addToList()}>
                  Ajouter
                </Button>
              </div>
            </div>
          ) : null
        }
      >
        {activeList ? (
          <>
            <p className="text-[0.72rem] text-muted">{activeList.description}</p>
            <div className="flex flex-wrap gap-1.5">
              {activeList.members.map((member) => (
                <span key={member.email} className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-[0.62rem] dark:bg-white/10">
                  <Avatar name={member.name} src={member.avatar} size={16} />
                  {member.name}
                  {member.role === "owner" ? " · hôte" : member.joined ? "" : " · invité"}
                </span>
              ))}
            </div>
            <div className="space-y-2">
              {activeList.items.length ? (
                activeList.items.map((item) => (
                  <div key={item.restaurantId} className="flex items-center gap-2 rounded-xl bg-white p-2 ring-1 ring-black/5 dark:bg-surface-dark dark:ring-white/10">
                    <Link to={`/restaurant/${item.slug}`} className="flex min-w-0 flex-1 items-center gap-2">
                      {item.photo ? <img src={item.photo} alt={item.name} className="h-10 w-10 rounded-lg object-cover" /> : null}
                      <div className="min-w-0">
                        <p className="truncate text-[0.74rem] font-semibold">{item.name}</p>
                        <p className="text-[0.6rem] text-muted">{item.rating.toFixed(1)} ★</p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      disabled={busy === `vote-${item.restaurantId}`}
                      onClick={() =>
                        void run(
                          `vote-${item.restaurantId}`,
                          async () => {
                            const result = await api.voteListItem(activeList.id, item.slug);
                            setActiveList(result.list);
                          },
                          "Vote enregistré.",
                        )
                      }
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[0.66rem] font-semibold ${
                        item.voted ? "bg-jade text-white" : "bg-black/5 text-muted dark:bg-white/10"
                      }`}
                    >
                      <Icon name="heart" size={12} fill={item.voted} /> {item.votes}
                    </button>
                  </div>
                ))
              ) : (
                <p className="rounded-xl bg-black/[0.04] px-3 py-3 text-[0.7rem] text-muted dark:bg-white/[0.06]">
                  Aucune adresse. Ajoutez-en une ci-dessous.
                </p>
              )}
            </div>
          </>
        ) : (
          <Skeleton className="h-24 w-full" />
        )}
      </Sheet>
    </div>
  );
}
