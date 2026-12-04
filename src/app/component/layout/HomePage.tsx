"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import FloatContact from "./floatContact";
import CatalogSection from "../sections/CatalogSection";
import ContactSection from "../sections/ContactSection";
import FooterSection from "./FooterSection";
import HeaderSection from "./HeaderSection";
import HeroSection from "../sections/HeroSection";
import MetricsSection from "../sections/MetricsSection";
import QuickDialog from "../sections/QuickDialog";
import RentalSection from "../sections/RentalSection";
import ResultsSection from "../sections/ResultsSection";
import ReviewsSection from "../sections/ReviewsSection";
import ServicesSection from "../sections/ServicesSection";
import {
  estimateServicePrice,
  emptyLead,
  navigation,
  type LeadFields,
  type ModalState,
  type Product,
  type Service,
} from "../../data/data";

export default function HomePage() {
  const [activeSection, setActiveSection] = useState("beranda");
  const [selectedCity, setSelectedCity] = useState("Jabode");
  const [modal, setModal] = useState<ModalState>(null);
  const [installIncluded, setInstallIncluded] = useState(false);
  const [eventType, setEventType] = useState("Dalam ruang");
  const [lead, setLead] = useState<LeadFields>(emptyLead);
  const [submittedLead, setSubmittedLead] = useState<LeadFields | null>(null);
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadSubmissionError, setLeadSubmissionError] = useState("");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (current?.target.id) setActiveSection(current.target.id);
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: [0, 0.2, 0.5] },
    );

    navigation.forEach(([, id]) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });

    return () => observer.disconnect();
  }, []);

  const closeModal = useCallback(() => setModal(null), []);

  const prefillService = useCallback((service: Service) => {
    const need =
      service.name === "Bongkar & pasang"
        ? "Bongkar Pasang AC"
        : service.name === "Isi freon"
          ? "Isi Freon R22"
          : service.name === "Perbaikan AC"
            ? "Biaya Pengecekan AC"
            : service.name;
    setLead((current) => ({ ...current, need }));
    setSubmittedLead(null);
    setLeadSubmissionError("");
    setModal(null);
    window.setTimeout(
      () =>
        document
          .getElementById("estimasi")
          ?.scrollIntoView({ behavior: "smooth" }),
      80,
    );
  }, []);

  const selectProduct = (product: Product) => {
    setInstallIncluded(false);
    setModal({ kind: "product", product });
  };

  const openEventEstimator = (venueType?: string) => {
    setEventType(venueType ?? "Dalam ruang");
    setModal({ kind: "event" });
  };

  const updateLead = <K extends keyof LeadFields>(
    key: K,
    value: LeadFields[K],
  ) => {
    setLead((current) => ({ ...current, [key]: value }));
    setSubmittedLead(null);
    setLeadSubmissionError("");
  };

  const submitLead = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedLead(null);
    setLeadSubmissionError("");
    setIsSubmittingLead(true);

    try {
      let response: Response;
      try {
        response = await fetch("/api/inquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "service",
            name: lead.name,
            phone: lead.phone,
            need: lead.need,
            acType: lead.acType,
            capacity: lead.capacity,
            units: lead.units,
            date: lead.date,
            area: lead.area,
            notes: lead.notes,
          }),
        });
      } catch {
        throw new Error("Tidak dapat terhubung ke server. Coba lagi.");
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new Error("Server mengirim respons yang tidak dapat dibaca.");
      }

      if (!response.ok) {
        throw new Error(readInquiryError(payload));
      }
      if (!isSavedInquiry(payload)) {
        throw new Error("Server belum mengonfirmasi penyimpanan permintaan.");
      }
      setSubmittedLead(lead);
    } catch (error) {
      setLeadSubmissionError(
        error instanceof Error
          ? error.message
          : "Permintaan gagal disimpan. Silakan coba lagi.",
      );
    } finally {
      setIsSubmittingLead(false);
    }
  };

  const estimatedPrice = estimateServicePrice(lead);

  return (
    <>
      <HeaderSection
        activeSection={activeSection}
        selectedCity={selectedCity}
        onCityChange={setSelectedCity}
      />
      <main>
        <HeroSection selectedCity={selectedCity} />
        <MetricsSection />
        <ServicesSection
          onSelectService={(service) => setModal({ kind: "service", service })}
        />
        <CatalogSection onSelectProduct={selectProduct} />
        <RentalSection onOpenEstimator={openEventEstimator} />
        <ResultsSection />
        <ReviewsSection />
        <ContactSection
          lead={lead}
          submittedLead={submittedLead}
          estimatedPrice={estimatedPrice}
          isSubmitting={isSubmittingLead}
          submissionError={leadSubmissionError}
          onUpdate={updateLead}
          onSubmit={submitLead}
        />
      </main>
      <FooterSection />
      <FloatContact />
      <QuickDialog
        modal={modal}
        installIncluded={installIncluded}
        onInstallChange={setInstallIncluded}
        onClose={closeModal}
        onPrefillService={prefillService}
        eventType={eventType}
        onEventTypeChange={setEventType}
      />
    </>
  );
}

function isSavedInquiry(payload: unknown): payload is {
  data: { id: string; type: string; status: string };
  error: null;
} {
  if (!payload || typeof payload !== "object" || !("data" in payload)) {
    return false;
  }
  const data = payload.data;
  return Boolean(
    data &&
      typeof data === "object" &&
      "id" in data &&
      typeof data.id === "string" &&
      "type" in data &&
      data.type === "SERVICE" &&
      "status" in data &&
      data.status === "NEW",
  );
}

function readInquiryError(payload: unknown) {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    payload.error &&
    typeof payload.error === "object" &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return "Permintaan gagal disimpan. Silakan coba lagi.";
}
