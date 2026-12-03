"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import s from "@/app/landing.module.css";

const links = [
  ["#guidance", "Explore guidance"],
  ["#how-it-works", "How it works"],
  ["#for-mentors", "For mentors"],
];

export function LandingNavigation() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1100px)");

    function resize() {
      const active = document.activeElement;

      if (
        active instanceof HTMLElement &&
        (nav.current?.contains(active) || active === button.current)
      ) {
        document.querySelector<HTMLAnchorElement>("#landing-header a")?.focus();
      }

      setOpen(false);
    }

    desktop.addEventListener("change", resize);
    return () => desktop.removeEventListener("change", resize);
  }, []);

  useEffect(() => {
    if (!open) return;

    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }

    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);

  function select(href: string) {
    setOpen(false);

    if (href.startsWith("#")) {
      requestAnimationFrame(() => {
        document.getElementById(href.slice(1))?.focus();
      });
    }
  }

  return (
    <div className={s.navigation}>
      <button
        ref={button}
        type="button"
        className={s.menuButton}
        aria-expanded={open}
        aria-controls="landing-navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? "Close" : "Menu"}
      </button>

      <nav
        ref={nav}
        id="landing-navigation"
        className={s.navLinks}
        data-open={open}
        aria-label="Main navigation"
      >
        {links.map(([href, label]) => (
          <a key={href} href={href} onClick={() => select(href)}>{label}</a>
        ))}

        <Link
          href="/login"
          className={s.mobileLink}
          onClick={() => select("/login")}
        >
          Log in
        </Link>

        <Link
          href="/register"
          className={`${s.button} ${s.mobileLink}`}
          onClick={() => select("/register")}
        >
          Get started
        </Link>
      </nav>
    </div>
  );
}

const topics = [
  {
    label: "Find your direction",
    hint: "Make sense of your options and decide what to explore next.",
    title: "Career direction",
    body: "You don’t need to have your career mapped out before talking to someone.",
    points: [
      "Explore what interests you",
      "Understand different roles",
      "Choose something small to try next",
    ],
  },
  {
    label: "Build with perspective",
    hint: "Get a fresh view of your work and the decisions behind it.",
    title: "Project perspective",
    body: "Bring the work you’ve already done. Get perspective on the problem, your decisions, and how you explain them.",
    points: [
      "Talk through your approach",
      "Identify a useful improvement",
      "Present your contribution clearly",
    ],
  },
  {
    label: "Understand the real world",
    hint: "Connect what you’re studying with how professionals work.",
    title: "Industry understanding",
    body: "Go beyond the syllabus with a conversation about everyday professional experience.",
    points: [
      "Ask about real working practices",
      "Understand how teams collaborate",
      "Connect your learning with practical skills",
    ],
  },
];

export function GuidanceTopics() {
  const [selected, setSelected] = useState(0);
  const topic = topics[selected];

  return (
    <div className={s.explore}>
      <div className={s.topicList} role="group" aria-label="Mentoring guidance topics">
        {topics.map((item, index) => (
          <button
            type="button"
            key={item.label}
            className={s.topic}
            aria-pressed={index === selected}
            aria-controls="guidance-panel"
            onClick={() => setSelected(index)}
          >
            <strong>{item.label}</strong>
            <span>{item.hint}</span>
          </button>
        ))}
      </div>

      <div
        id="guidance-panel"
        className={s.topicArt}
        aria-live="polite"
        aria-atomic="true"
      >
        <p className={s.eyebrow}>Make mentoring meaningful</p>
        <div className={s.noteCard}>
          <h3>{topic.title}</h3>
          <p>{topic.body}</p>
          <ul>
            {topic.points.map(point => (
              <li key={point}><span aria-hidden="true">✓</span>{point}</li>
            ))}
          </ul>
        </div>
        <p className={s.topicCaption}>Choose a focus. Bring your own goals.</p>
      </div>
    </div>
  );
}
