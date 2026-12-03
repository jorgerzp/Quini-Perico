import React, { useState, useEffect, useCallback, useMemo } from "react";
import confetti from "canvas-confetti";
import { API_URL } from "../config";
import { TeamName } from "../utils/teamUtils";
import EstadisticasModal from "./EstadisticasModal";

const GOAL_OPTIONS = ["0", "1", "2", "M"];

const emptyPredictions = {
  partido1: { local: null, visitante: null },
  partido2: { local: null, visitante: null },
  partido3: { local: null, visitante: null },
  partido4: { local: null, visitante: null },
  partido5: { local: null, visitante: null },
  partido6: { local: null, visitante: null },
};

export default function BoletoView({
  usuarioActivo,
  usuarios = [],
  onJugadaConfirmada,
  partidos = null,
  numeroJornada = 7,
  onIrAdmin,
  onIrResultados,
  onIrPagos,
}) {
  const [predictions, setPredictions] = useState(emptyPredictions);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [apuestaRecienGuardada, setApuestaRecienGuardada] = useState(false);
  const [cargandoIA, setCargandoIA] = useState(false);
  const [infoIA, setInfoIA] = useState(null);
  const [mostrarModalIA, setMostrarModalIA] = useState(false);
  const [apuestasAnonimas, setApuestasAnonimas] = useState({});
  const [mostrarBoletoSellado, setMostrarBoletoSellado] = useState(false);

  // Estados para estadísticas oficiales API-Sports V3
  const [cargandoStatsKey, setCargandoStatsKey] = useState(null);
  const [modalStatsData, setModalStatsData] = useState(null);
  const [modalStatsError, setModalStatsError] = useState(null);
  const [mostrarModalStats, setMostrarModalStats] = useState(false);
  const [partidoStatsActivo, setPartidoStatsActivo] = useState(null);

  const hayPartidos = Array.isArray(partidos) && partidos.length === 6 && partidos.every((p) => p.home && p.away);
  const isJorge = usuarioActivo?.nombre === "Jorge" || usuarioActivo?.rol === "superadmin";
  const isDemo = usuarioActivo?.rol === "demo" || usuarioActivo?.isDemo || usuarioActivo?.nombre?.toLowerCase() === "demo";
  const userName = isDemo ? "INVITADO DEMO" : usuarioActivo?.nombre ? usuarioActivo.nombre.toUpperCase() : "MIEMBRO";

  // Cargar y actualizar en vivo las apuestas anónimas de cada partido
  const cargarApuestasAnonimas = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/jornada/apuestas-anonimas`);
      if (res.ok) {
        const data = await res.json();
        if (data?.partidos) {
          setApuestasAnonimas(data.partidos);
        }
      }
    } catch (err) {
      console.error("Error al cargar apuestas anónimas:", err);
    }
  }, []);

  useEffect(() => {
    cargarApuestasAnonimas();
    const interval = setInterval(() => {
      cargarApuestasAnonimas();
    }, 4000);
    return () => clearInterval(interval);
  }, [cargarApuestasAnonimas]);

  // Resetear estado al cambiar de usuario o jornada
  useEffect(() => {
    setApuestaRecienGuardada(false);
  }, [usuarioActivo?.id, numeroJornada]);

  // Si usuarioActivo o su registro en la lista tiene jugada en esta misma jornada activa, o acaba de guardarla
  const userEnLista = usuarios.find(
    (u) => u.id === usuarioActivo?.id || u.nombre === usuarioActivo?.nombre
  );
  const haJugadoReal = Boolean(usuarioActivo?.haJugado || userEnLista?.haJugado);
  const jornadaNumReal = usuarioActivo?.jornadaActualNumero || userEnLista?.jornadaActualNumero;
  const coincideJornada = !jornadaNumReal || Number(jornadaNumReal) === Number(numeroJornada);

  const yaHaJugado = Boolean(
    !isDemo && (
      apuestaRecienGuardada ||
      (haJugadoReal && coincideJornada)
    )
  );

  // Estado de Pago de Cuotas Mensuales (Jorge y Demo están exentos)
  const haPagadoMes = isJorge || isDemo || (
    userEnLista?.haPagadoMes !== undefined
      ? userEnLista.haPagadoMes
      : (usuarioActivo?.haPagadoMes !== undefined ? usuarioActivo.haPagadoMes : true)
  );
  const tienePagoPendiente = !isJorge && !isDemo && !haPagadoMes;
  const mesPendienteTextoRaw = userEnLista?.mesPendienteTexto || usuarioActivo?.mesPendienteTexto || "el mes en curso";
  const mesPendienteTexto = mesPendienteTextoRaw.includes(",")
    ? mesPendienteTextoRaw.split(",")[0].trim()
    : mesPendienteTextoRaw;


  useEffect(() => {
    if (usuarioActivo?.jugadaActual && coincideJornada) {
      try {
        const parsed =
          typeof usuarioActivo.jugadaActual === "string"
            ? JSON.parse(usuarioActivo.jugadaActual)
            : usuarioActivo.jugadaActual;
        setPredictions({
          partido1: { local: null, visitante: null, ...parsed.partido1 },
          partido2: { local: null, visitante: null, ...parsed.partido2 },
          partido3: { local: null, visitante: null, ...parsed.partido3 },
          partido4: { local: null, visitante: null, ...parsed.partido4 },
          partido5: { local: null, visitante: null, ...parsed.partido5 },
          partido6: { local: null, visitante: null, ...parsed.partido6 },
        });
      } catch {
        setPredictions(emptyPredictions);
      }
    } else {
      setPredictions(emptyPredictions);
    }
    setFeedback(null);
  }, [usuarioActivo?.id, numeroJornada, coincideJornada]);

  let totalSubmitted = 0;
  Object.values(predictions).forEach((p) => {
    if (p.local !== null) totalSubmitted++;
    if (p.visitante !== null) totalSubmitted++;
  });
  const isComplete = totalSubmitted === 12;

  // Comprobar en tiempo real si el boleto es 100% idéntico a uno ya registrado por otro miembro EXCLUSIVAMENTE EN ESTA MISMA JORNADA
  const usuarioCoincidente = React.useMemo(() => {
    if (!isComplete) return null;
    const otros = (usuarios || []).filter(
      (u) =>
        u.id !== usuarioActivo?.id &&
        u.haJugado &&
        u.jugadaActual &&
        (!u.jornadaActualNumero || Number(u.jornadaActualNumero) === Number(numeroJornada))
    );

    for (const otro of otros) {
      const pOtro = otro.jugadaActual;
      let identico = true;
      for (let i = 1; i <= 6; i++) {
        const k = `partido${i}`;
        const mAct = predictions[k] || {};
        const mOtro = pOtro[k] || {};
        const l1 = String(mAct.local ?? "").trim();
        const l2 = String(mOtro.local ?? "").trim();
        const v1 = String(mAct.visitante ?? "").trim();
        const v2 = String(mOtro.visitante ?? "").trim();
        if (l1 !== l2 || v1 !== v2) {
          identico = false;
          break;
        }
      }
      if (identico) {
        return otro;
      }
    }
    return null;
  }, [predictions, isComplete, usuarios, usuarioActivo, numeroJornada]);

  // Si Jorge aún no ha introducido los partidos de la jornada
  if (!hayPartidos) {
    if (!isJorge) {
      return (
        <div className="max-w-2xl py-12 sm:py-20 animate-in fade-in duration-300 bg-white/30 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] rounded-3xl px-8 sm:px-12">
          <span className="text-xs font-semibold tracking-widest text-stone-400 uppercase block mb-3">
            JORNADA {numeroJornada} · ESTADO
          </span>
          <h2 className="text-4xl sm:text-6xl font-extrabold tracking-tighter text-stone-800">
            Aún no hay quinigol disponible
          </h2>
          <p className="text-base text-stone-500 font-normal mt-4 leading-relaxed max-w-lg">
            Jorge aún no ha introducido los equipos de la Jornada {numeroJornada}. En cuanto los guarde en el panel de control, aparecerán aquí para realizar tus pronósticos.
          </p>
        </div>
      );
    }

    // Si es Jorge (Superadmin)
    return (
      <div className="max-w-2xl py-12 sm:py-20 animate-in fade-in duration-300 bg-white/30 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] rounded-3xl px-8 sm:px-12">
        <span className="text-xs font-semibold tracking-widest text-stone-400 uppercase block mb-3">
          SUPERADMIN · JORNADA {numeroJornada}
        </span>
        <h2 className="text-4xl sm:text-6xl font-extrabold tracking-tighter text-stone-800">
          Configura los partidos de la Jornada {numeroJornada}
        </h2>
        <p className="text-base text-stone-500 font-normal mt-4 leading-relaxed max-w-lg">
          Introduce los nombres de los equipos que se enfrentan en los 6 partidos (subiendo foto con OCR o escribiéndolos). Al guardarlos, se actualizarán para todos los miembros.
        </p>

        {onIrAdmin && (
          <button
            type="button"
            onClick={onIrAdmin}
            className="mt-8 bg-stone-800 text-white text-base font-semibold tracking-tight rounded-full py-4 px-10 shadow-[0_10px_30px_rgba(40,36,32,0.2)] hover:bg-stone-700 transition-all cursor-pointer inline-block"
          >
            Configurar en Superadmin
          </button>
        )}
      </div>
    );
  }

  // SI EL USUARIO YA HA JUGADO EN ESTA JORNADA: MOSTRAR EXCLUSIVAMENTE EL MENSAJE DE CORRECTAMENTE GUARDADA
  if (yaHaJugado) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto py-12 sm:py-20 animate-in fade-in duration-300">
        <section className="bg-white/30 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] rounded-3xl p-8 sm:p-14 text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-stone-900 text-white mx-auto flex items-center justify-center shadow-lg shadow-black/20">
            <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <div>
            <span className="text-xs font-semibold tracking-widest text-stone-400 uppercase block mb-2 font-mono">
              JORNADA {numeroJornada} · APUESTA OFICIAL
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tighter text-stone-800">
              Apuesta guardada correctamente
            </h2>
            <p className="text-sm sm:text-base text-stone-600 font-medium mt-4 leading-relaxed max-w-md mx-auto">
              Tu apuesta para la Jornada {numeroJornada} ha sido registrada y sellada con éxito. Ya no es posible volver a rellenarla hasta que el Superadmin cree una nueva jornada.
            </p>
          </div>

          <div className="pt-2 flex flex-col items-center gap-3">
            <p className="text-xs text-stone-500 font-medium bg-white/40 border border-white/60 rounded-2xl py-3 px-5 inline-block">
              Ya puedes consultar en vivo las apuestas enviadas por los demás miembros en la sección <strong>Resultados</strong>.
            </p>
            {onIrResultados && (
              <button
                type="button"
                onClick={onIrResultados}
                className="mt-2 bg-stone-800 text-white text-sm font-semibold tracking-tight rounded-full py-3.5 px-8 shadow-[0_10px_30px_rgba(40,36,32,0.2)] hover:bg-stone-700 transition-all cursor-pointer flex items-center gap-2 hover-negro-brillante"
              >
                <span>Ver Apuestas de la Peña en Resultados</span>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            )}

            <button
              type="button"
              id="btn-toggle-ver-apuestas-partido"
              onClick={() => setMostrarBoletoSellado(!mostrarBoletoSellado)}
              className="mt-2 bg-white/40 hover:bg-white/70 border border-white/60 text-stone-700 text-xs font-bold uppercase tracking-wider rounded-full py-2.5 px-6 shadow-2xs transition-all cursor-pointer flex items-center gap-2 hover-negro-brillante"
            >
              <svg className="w-4 h-4 text-stone-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span>{mostrarBoletoSellado ? "Ocultar detalles de partidos" : "Ver resultados ya apostados en cada partido"}</span>
            </button>
          </div>
        </section>

        {mostrarBoletoSellado && (
          <section className="space-y-4 pt-4 animate-in fade-in duration-300">
            <div className="flex items-center justify-between pb-2 border-b border-white/40">
              <span className="text-xs font-bold font-mono tracking-widest text-stone-500 uppercase">
                TU APUESTA SELLADA Y PRONÓSTICOS REGISTRADOS
              </span>
              <span className="text-xs font-semibold text-stone-600 bg-white/40 px-3 py-1 rounded-full border border-white/60">
                Solo lectura
              </span>
            </div>

            {partidos.map((match, idx) => {
              const key = match.key || `partido${idx + 1}`;
              const current = predictions[key] || { local: "-", visitante: "-" };
              const anonimosPartido = apuestasAnonimas[key] || [];
              const totalApuestasPartido = anonimosPartido.reduce((acc, curr) => acc + (curr.repeticiones || 1), 0);
              const tieneSeleccion = current.local !== null && current.visitante !== null;
              const seleccionActual = tieneSeleccion ? `${current.local} - ${current.visitante}` : null;

              return (
                <div
                  key={match.id || idx}
                  className="py-6 px-6 sm:px-8 bg-white/30 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] rounded-3xl"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <span className="text-xs font-bold font-mono tracking-widest text-stone-400 uppercase">
                      PARTIDO {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-stone-500 uppercase">
                        Tu pronóstico:
                      </span>
                      <span className="font-mono text-sm font-black px-3 py-1 rounded-xl bg-stone-900 text-white shadow-xs">
                        {current.local} - {current.visitante}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white/40 border border-white/60">
                      <TeamName name={match.home} />
                      <span className="font-mono text-base font-black px-3 py-1 rounded-xl bg-white/80 text-stone-900 shadow-2xs border border-white/90">
                        {current.local ?? "-"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white/40 border border-white/60">
                      <TeamName name={match.away} />
                      <span className="font-mono text-base font-black px-3 py-1 rounded-xl bg-white/80 text-stone-900 shadow-2xs border border-white/90">
                        {current.visitante ?? "-"}
                      </span>
                    </div>
                  </div>

                  {/* Resultados ya apostados en este partido (anónimo) */}
                  <div className="mt-4 pt-3 border-t border-white/40">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-stone-700">
                          Resultados apostados por la peña:
                        </span>
                        <span className="text-[10px] font-semibold text-stone-500 bg-white/50 border border-white/70 px-2.5 py-0.5 rounded-full">
                          Sin nombres
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-800 border border-emerald-400/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>En vivo ({totalApuestasPartido} apuestas)</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {anonimosPartido.map((item, aIdx) => {
                        const esTuSeleccion =
                          tieneSeleccion &&
                          String(current.local).trim() === String(item.local).trim() &&
                          String(current.visitante).trim() === String(item.visitante).trim();

                        return (
                          <div
                            key={aIdx}
                            className={`flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-mono ${
                              esTuSeleccion
                                ? "bg-stone-900 text-white border-stone-900 shadow-xs ring-1 ring-stone-900/30"
                                : "bg-white/40 border-white/60 text-stone-800"
                            }`}
                          >
                            <span className="font-bold">{item.resultado}</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                              esTuSeleccion ? "bg-white/20 text-white" : "bg-stone-900/10 text-stone-700"
                            }`}>
                              {item.repeticiones > 1 ? `×${item.repeticiones}` : "1"}
                            </span>
                            {esTuSeleccion && (
                              <span className="text-[10px] font-sans font-bold text-emerald-400">✓ Tu elección</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  // SI EL USUARIO NO HA PAGADO EL MES ACTUAL EN CURSO: BLOQUEAR ACCESO AL BOLETO POR COMPLETO
  if (tienePagoPendiente) {
    return (
      <div className="max-w-2xl mx-auto py-12 sm:py-20 animate-in fade-in duration-300">
        <section className="bg-amber-950/90 backdrop-blur-xl border border-amber-500/50 shadow-[0_12px_36px_rgba(245,158,11,0.25)] rounded-3xl p-8 sm:p-14 text-center space-y-6 text-white">
          <div className="w-16 h-16 rounded-full bg-amber-500/20 border border-amber-400/40 mx-auto flex items-center justify-center shadow-lg">
            <svg className="w-8 h-8 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>

          <div>
            <span className="text-xs font-semibold tracking-widest text-amber-300 uppercase block mb-2 font-mono">
              JORNADA {numeroJornada} · CUOTA MENSUAL PENDIENTE
            </span>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tighter text-white">
              Debes abonar {mesPendienteTexto}
            </h2>
            <p className="text-sm sm:text-base text-stone-200 font-medium mt-4 leading-relaxed max-w-md mx-auto">
              Para poder realizar y sellar tu apuesta de la Jornada {numeroJornada}, debes estar al corriente de pago de{" "}
              <strong className="text-amber-300 font-semibold">{mesPendienteTexto}</strong>.
              <br />
              Realiza el Bizum a Jorge para que valide tu pago y se desbloquee tu boleto automáticamente.
            </p>
          </div>

          {onIrPagos && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                id="btn-ir-pagos-bloqueo"
                onClick={onIrPagos}
                className="bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold tracking-tight rounded-full py-3.5 px-8 shadow-lg transition-all cursor-pointer flex items-center gap-2"
              >
                <span>Ver Estado de Pagos</span>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // PARTIDOS DISPONIBLES: RENDERIZAR BOLETO
  const handleSelectGoal = (matchKey, side, value) => {
    setPredictions((prev) => {
      const matchObj = prev[matchKey] || { local: null, visitante: null };
      return {
        ...prev,
        [matchKey]: {
          ...matchObj,
          [side]: matchObj[side] === value ? null : value,
        },
      };
    });
    setFeedback(null);
  };

  const handleInputGoal = (matchKey, side, rawValue) => {
    let val = String(rawValue || "").trim().toUpperCase();
    if (val === "3") val = "M";
    if (val === "" || val === "-") {
      setPredictions((prev) => ({
        ...prev,
        [matchKey]: {
          ...(prev[matchKey] || { local: null, visitante: null }),
          [side]: null,
        },
      }));
    } else if (GOAL_OPTIONS.includes(val)) {
      setPredictions((prev) => ({
        ...prev,
        [matchKey]: {
          ...(prev[matchKey] || { local: null, visitante: null }),
          [side]: val,
        },
      }));
    }
    setFeedback(null);
  };

  const handleSelectBothGoals = (matchKey, localVal, visitanteVal) => {
    setPredictions((prev) => ({
      ...prev,
      [matchKey]: {
        local: localVal,
        visitante: visitanteVal,
      },
    }));
    setFeedback(null);
  };

  const handleClear = () => {
    setPredictions({
      partido1: { local: null, visitante: null },
      partido2: { local: null, visitante: null },
      partido3: { local: null, visitante: null },
      partido4: { local: null, visitante: null },
      partido5: { local: null, visitante: null },
      partido6: { local: null, visitante: null },
    });
    setFeedback(null);
  };

  const handleAutoFill = () => {
    const randomPreds = {};
    for (let i = 1; i <= 6; i++) {
      randomPreds[`partido${i}`] = {
        local: GOAL_OPTIONS[Math.floor(Math.random() * GOAL_OPTIONS.length)],
        visitante: GOAL_OPTIONS[Math.floor(Math.random() * GOAL_OPTIONS.length)],
      };
    }
    setPredictions(randomPreds);
    setFeedback(null);
  };

  const handleRellenarConIA = async () => {
    if (cargandoIA || yaHaJugado) return;
    setCargandoIA(true);
    setFeedback(null);

    try {
      const res = await fetch(`${API_URL}/api/ia/pronostico`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ partidos }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar el pronóstico con IA.");

      if (data.pronosticos) {
        setPredictions(data.pronosticos);
      }
      setInfoIA(data);
      setMostrarModalIA(true);

      confetti({
        particleCount: 75,
        spread: 70,
        origin: { y: 0.5 },
      });
    } catch (err) {
      console.warn("Fallo IA, recurriendo a generador local:", err.message);
      handleAutoFill();
      setFeedback({
        type: "error",
        text: "Hubo un problema al contactar con la IA. Se ha generado un pronóstico estadístico alternativo.",
      });
    } finally {
      setCargandoIA(false);
    }
  };

  const handleConfirmTicket = async () => {
    if (submitting || yaHaJugado) return;

    if (tienePagoPendiente) {
      setFeedback({
        type: "error",
        text: `Debes abonar ${mesPendienteTexto} para poder sellar tu apuesta en la peña.`,
      });
      return;
    }

    if (isDemo) {
      setFeedback({
        type: "error",
        text: "Modo Demostración: Estás en una cuenta de demostración (solo lectura). No es posible sellar apuestas oficiales.",
      });
      return;
    }

    if (!isComplete) {
      setFeedback({
        type: "error",
        text: "Completa los 12 pronósticos de los 6 partidos antes de sellar tu apuesta.",
      });
      return;
    }

    if (usuarioCoincidente) {
      setFeedback({
        type: "error",
        text: `Tu apuesta es 100% idéntica a la de ${usuarioCoincidente.nombre}. No se permiten dos apuestas iguales en la misma jornada; debes modificar al menos un resultado para poder guardar.`,
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch(`${API_URL}/api/jugadas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuarioId: usuarioActivo?.id,
          pronosticos: predictions,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo sellar la apuesta.");

      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 },
      });

      // Pasar de inmediato al estado guardado para quitar el formulario y evitar clics duplicados
      setApuestaRecienGuardada(true);

      if (onJugadaConfirmada) {
        onJugadaConfirmada();
      }
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
      setSubmitting(false);
    }
  };

  const getMatchSummary = (homeGoal, awayGoal) => {
    if (homeGoal === null || awayGoal === null) {
      return { text: "PENDIENTE", badgeClass: "" };
    }
    const val = (g) => (g === "M" ? 3 : parseInt(g, 10));
    const homeNum = val(homeGoal);
    const awayNum = val(awayGoal);

    if (homeNum > awayNum) {
      return { text: `${homeGoal} - ${awayGoal} · VICTORIA LOCAL` };
    } else if (awayNum > homeNum) {
      return { text: `${homeGoal} - ${awayGoal} · VICTORIA VISITANTE` };
    } else {
      return { text: `${homeGoal} - ${awayGoal} · EMPATE` };
    }
  };

  // Consultar estadísticas oficiales reales en API-Sports V3
  const handleVerEstadisticas = async (home, away, key) => {
    if (cargandoStatsKey) return;
    setCargandoStatsKey(key);
    setPartidoStatsActivo({ home, away, key });
    setModalStatsError(null);
    setMostrarModalStats(true);
    setModalStatsData(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    try {
      const res = await fetch(
        `${API_URL}/api/estadisticas/${encodeURIComponent(home)}/${encodeURIComponent(away)}`,
        { signal: controller.signal }
      );
      clearTimeout(timeoutId);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "No se pudieron obtener las estadísticas oficiales de este partido.");
      }
      setModalStatsData(data);
    } catch (err) {
      clearTimeout(timeoutId);
      console.error("Error al cargar estadísticas:", err);
      if (err.name === "AbortError") {
        setModalStatsError("La consulta tardó demasiado. Pulsa en 'Reintentar' para obtener los datos.");
      } else {
        setModalStatsError(err.message || "Error al conectar con el servidor de estadísticas.");
      }
    } finally {
      setCargandoStatsKey(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-24 animate-in fade-in duration-300">
      <section className="pb-8 mb-2 bg-white/30 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] rounded-3xl px-6 sm:px-10 py-8">
        <div className="flex items-center justify-between gap-4 mb-3">
          <span className="text-xs font-semibold tracking-widest text-stone-400 uppercase">
            JORNADA {numeroJornada} · APUESTA OFICIAL
          </span>
          {isDemo && (
            <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-900 border border-amber-500/30 px-3 py-1 rounded-full">
              Modo Demostración · Solo Lectura
            </span>
          )}
        </div>

        <h2 className="text-5xl sm:text-6xl md:text-7xl font-extrabold tracking-tighter text-stone-800">
          APUESTA DE {userName}
        </h2>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-6">
          <span className="text-xs font-semibold tracking-widest uppercase text-stone-400">
            Pronostica los goles (0, 1, 2, M) de los 6 partidos
          </span>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              id="btn-rellenar-ia"
              disabled={cargandoIA}
              onClick={handleRellenarConIA}
              title="Analiza datos estadísticos, dinámicas y xG de los 6 partidos con IA"
              className="bg-white/40 border border-white/60 hover:bg-white/70 text-stone-900 rounded-full px-6 py-3 text-xs font-bold uppercase tracking-wider transition-all duration-300 cursor-pointer shadow-xs flex items-center gap-2 disabled:opacity-50 hover-negro-brillante"
            >
              <span>{cargandoIA ? "Analizando con IA..." : "Rellenar con IA ✨"}</span>
            </button>

            {infoIA && (
              <button
                type="button"
                id="btn-ver-analisis-ia"
                onClick={() => setMostrarModalIA(true)}
                className="text-xs font-semibold text-stone-600 hover:text-stone-900 underline transition-colors cursor-pointer px-2 py-3 flex items-center gap-1"
              >
                <span>Ver análisis IA</span>
                <span className="text-[11px]">💡</span>
              </button>
            )}

            {totalSubmitted > 0 && (
              <button
                type="button"
                id="btn-clear-ticket"
                onClick={handleClear}
                className="text-xs font-semibold tracking-wider uppercase text-stone-400 hover:text-stone-800 transition-colors cursor-pointer px-2 py-3"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Filas Planas de los 6 Partidos con marcadores y resultados anónimos en vivo */}
      <section className="space-y-4">
        {partidos.map((match, idx) => {
          const key = match.key || `partido${idx + 1}`;
          const current = predictions[key] || { local: null, visitante: null };
          const summary = getMatchSummary(current.local, current.visitante);
          const anonimosPartido = apuestasAnonimas[key] || [];
          const totalApuestasPartido = anonimosPartido.reduce((acc, curr) => acc + (curr.repeticiones || 1), 0);
          const tieneSeleccion = current.local !== null && current.visitante !== null;
          const seleccionActual = tieneSeleccion ? `${current.local} - ${current.visitante}` : null;
          const coincideConAlguno = tieneSeleccion && anonimosPartido.some(
            (item) => String(item.local).trim() === String(current.local).trim() && String(item.visitante).trim() === String(current.visitante).trim()
          );

          return (
            <div
              key={match.id || idx}
              className="py-7 px-6 sm:px-8 bg-white/30 backdrop-blur-xl border border-white/50 shadow-[0_8px_32px_0_rgba(0,0,0,0.05)] rounded-3xl transition-all"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold font-mono tracking-widest text-stone-400 uppercase">
                    PARTIDO {String(idx + 1).padStart(2, "0")}
                  </span>

                  <button
                    type="button"
                    id={`btn-stats-match-${idx + 1}`}
                    onClick={() => handleVerEstadisticas(match.home, match.away, key)}
                    disabled={cargandoStatsKey === key}
                    className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-white/40 hover:bg-white/80 border border-white/60 text-stone-700 hover:text-stone-900 transition-all duration-300 cursor-pointer flex items-center gap-1.5 hover-negro-brillante shadow-2xs disabled:opacity-50"
                    title={`Ver estadísticas reales H2H y estado de forma de ${match.home} vs ${match.away} (API-Sports V3)`}
                  >
                    {cargandoStatsKey === key ? (
                      <>
                        <span className="w-3 h-3 border-2 border-stone-800 border-t-transparent rounded-full animate-spin" />
                        <span>Cargando datos...</span>
                      </>
                    ) : (
                      <>
                        <span>Ver Estadísticas 📊</span>
                      </>
                    )}
                  </button>
                </div>

                <span className="text-xs font-mono font-medium text-stone-500 uppercase">
                  {summary.text}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12 items-center">
                {/* Equipo Local */}
                <div className="flex items-center justify-between gap-3 sm:gap-4 min-w-0">
                  <TeamName name={match.home} />

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <input
                      type="text"
                      id={`input-match-${idx + 1}-home`}
                      value={current.local ?? ""}
                      onChange={(e) => handleInputGoal(key, "local", e.target.value)}
                      placeholder="-"
                      maxLength={1}
                      title={`Escribe el resultado para ${match.home} (0, 1, 2 o M)`}
                      className="w-10 h-10 sm:w-12 sm:h-12 text-center font-mono font-black text-base sm:text-lg rounded-2xl bg-white/40 border border-white/60 focus:bg-white/80 focus:ring-2 focus:ring-stone-900 focus:outline-none text-stone-900 shadow-2xs mr-1 transition-all"
                    />
                    {GOAL_OPTIONS.map((g) => {
                      const selected = current.local === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          id={`btn-match-${idx + 1}-home-${g}`}
                          onClick={() => handleSelectGoal(key, "local", g)}
                          className={`font-mono text-sm sm:text-base cursor-pointer flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 ${
                            selected
                              ? "bg-gradient-to-b from-neutral-900 to-black text-white font-bold rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.3)] border border-white/20 scale-105 transition-all duration-300"
                              : "bg-white/30 border border-white/50 text-stone-600 font-medium rounded-2xl hover:bg-white/50 hover-negro-brillante transition-all duration-300"
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Equipo Visitante */}
                <div className="flex items-center justify-between gap-3 sm:gap-4 min-w-0">
                  <TeamName name={match.away} />

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <input
                      type="text"
                      id={`input-match-${idx + 1}-away`}
                      value={current.visitante ?? ""}
                      onChange={(e) => handleInputGoal(key, "visitante", e.target.value)}
                      placeholder="-"
                      maxLength={1}
                      title={`Escribe el resultado para ${match.away} (0, 1, 2 o M)`}
                      className="w-10 h-10 sm:w-12 sm:h-12 text-center font-mono font-black text-base sm:text-lg rounded-2xl bg-white/40 border border-white/60 focus:bg-white/80 focus:ring-2 focus:ring-stone-900 focus:outline-none text-stone-900 shadow-2xs mr-1 transition-all"
                    />
                    {GOAL_OPTIONS.map((g) => {
                      const selected = current.visitante === g;
                      return (
                        <button
                          key={g}
                          type="button"
                          id={`btn-match-${idx + 1}-away-${g}`}
                          onClick={() => handleSelectGoal(key, "visitante", g)}
                          className={`font-mono text-sm sm:text-base cursor-pointer flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 ${
                            selected
                              ? "bg-gradient-to-b from-neutral-900 to-black text-white font-bold rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.3)] border border-white/20 scale-105 transition-all duration-300"
                              : "bg-white/30 border border-white/50 text-stone-600 font-medium rounded-2xl hover:bg-white/50 hover-negro-brillante transition-all duration-300"
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* BLOQUE DE RESULTADOS YA APOSTADOS EN ESTE PARTIDO (SIN NOMBRES) */}
              <div className="mt-5 pt-4 border-t border-white/40">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-700 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 text-stone-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                      <span>Resultados ya apostados en este partido:</span>
                    </span>
                    <span className="text-[10px] font-semibold text-stone-500 bg-white/50 border border-white/70 px-2.5 py-0.5 rounded-full shadow-2xs">
                      Sin nombres · Solo marcadores
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-800 border border-emerald-400/40">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>En directo</span>
                      {totalApuestasPartido > 0 && (
                        <span className="font-mono text-stone-700 font-extrabold ml-1">
                          ({totalApuestasPartido} {totalApuestasPartido === 1 ? "apuesta" : "apuestas"})
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {anonimosPartido.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {anonimosPartido.map((item, aIdx) => {
                      const esSeleccionado =
                        tieneSeleccion &&
                        String(current.local).trim() === String(item.local).trim() &&
                        String(current.visitante).trim() === String(item.visitante).trim();

                      return (
                        <button
                          key={aIdx}
                          type="button"
                          onClick={() => {
                            handleSelectBothGoals(key, item.local, item.visitante);
                          }}
                          title={`Aplicar ${item.resultado} a tu pronóstico (${item.repeticiones} persona${item.repeticiones > 1 ? "s ya lo han" : " ya lo ha"} apostado)`}
                          className={`group flex items-center gap-2 px-3.5 py-1.5 rounded-2xl border transition-all duration-200 cursor-pointer ${
                            esSeleccionado
                              ? "bg-gradient-to-b from-neutral-900 to-black text-white border-stone-800 shadow-md scale-105 ring-2 ring-stone-900/30"
                              : "bg-white/40 hover:bg-white/80 border-white/60 text-stone-800 shadow-2xs hover:scale-102 hover-negro-brillante"
                          }`}
                        >
                          <span className="font-mono text-sm font-extrabold tracking-tight">
                            {item.resultado}
                          </span>

                          <span
                            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                              esSeleccionado
                                ? "bg-white/20 text-white"
                                : "bg-stone-900/10 text-stone-700 group-hover:bg-stone-900/20"
                            }`}
                          >
                            {item.repeticiones > 1 ? `${item.repeticiones} pers.` : "1 pers."}
                          </span>

                          {esSeleccionado && (
                            <span className="text-[10px] font-sans font-bold text-emerald-400">
                              ✓ Tu selección
                            </span>
                          )}
                        </button>
                      );
                    })}

                    {tieneSeleccion && !coincideConAlguno && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-amber-500/15 border border-amber-400/50 text-[11px] font-semibold text-amber-900 shadow-2xs">
                        <span className="text-amber-600">✨</span>
                        <span>Tu resultado <strong>{seleccionActual}</strong> es inédito en la peña (nadie más lo ha puesto)</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="py-2.5 px-4 rounded-2xl bg-white/25 border border-white/40 text-xs text-stone-500 font-medium flex items-center justify-between gap-2">
                    <span>Aún no hay apuestas selladas para este partido por ningún miembro.</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-600 bg-white/50 px-2.5 py-1 rounded-xl border border-white/60">
                      ¡Sé el primero!
                    </span>
                  </div>
                )}
              </div>

            </div>
          );
        })}
      </section>

      {/* Botón de Acción Principal y Mensajes de Estado */}
      <section className="pt-10 max-w-xl mx-auto text-center space-y-4">
        {/* Banner prominente si el usuario no ha abonado el mes correspondiente */}
        {tienePagoPendiente && (
          <div className="p-6 rounded-3xl text-center bg-amber-950/90 border border-amber-500/50 shadow-[0_12px_36px_rgba(245,158,11,0.25)] text-white backdrop-blur-xl animate-in fade-in space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 font-bold uppercase tracking-wider text-xs border border-amber-500/30">
              <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>Cuota Mensual Pendiente</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              Debes abonar {mesPendienteTexto}
            </h3>
            <p className="text-sm text-stone-200 leading-relaxed max-w-md mx-auto">
              Para poder sellar tu apuesta oficial de la peña, debes estar al corriente de pago de{" "}
              <strong className="text-amber-300 font-semibold">{mesPendienteTexto}</strong>.
              <br />
              Por favor, realiza el abono por Bizum a Jorge o contacta con el Superadmin para validar tu pago.
            </p>
          </div>
        )}

        {/* Banner prominente si la apuesta coincide al 100% con otro participante */}
        {usuarioCoincidente && (
          <div className="p-6 rounded-3xl text-center bg-red-950/90 border border-red-500/50 shadow-[0_12px_36px_rgba(239,68,68,0.25)] text-white backdrop-blur-xl animate-in fade-in space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-500/20 text-red-300 font-bold uppercase tracking-wider text-xs border border-red-500/30">
              <svg className="w-4 h-4 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>Apuesta Idéntica No Permitida</span>
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              ¡Combinación idéntica a la de {usuarioCoincidente.nombre}!
            </h3>
            <p className="text-sm text-stone-200 leading-relaxed max-w-md mx-auto">
              En las normas de la peña no se permiten dos apuestas iguales en la misma jornada.
              <br />
              <strong className="text-amber-300 font-semibold">Estás obligado a modificar al menos un resultado</strong> para que no sea idéntico y poder sellar tu apuesta.
            </p>
          </div>
        )}

        {feedback && (
          <div
            className={`p-4 rounded-2xl text-xs sm:text-sm font-semibold tracking-wide transition-all backdrop-blur-xl ${
              feedback.type === "success"
                ? "bg-emerald-500/20 border border-emerald-500/50 text-emerald-900"
                : "bg-red-500/20 border border-red-500/50 text-red-900"
            }`}
          >
            <span>{feedback.text}</span>
          </div>
        )}

        <button
          type="button"
          id="btn-confirmar-boleto"
          disabled={submitting || tienePagoPendiente || (!isDemo && (!isComplete || Boolean(usuarioCoincidente))) || yaHaJugado}
          onClick={handleConfirmTicket}
          className={`w-full py-4 px-8 rounded-full text-base md:text-lg font-semibold tracking-tight transition-all ${
            isDemo
              ? "bg-stone-800 text-amber-200 border border-amber-400/30 cursor-pointer hover:bg-stone-700"
              : tienePagoPendiente
              ? "bg-amber-950/40 border border-amber-500/40 text-amber-300/80 cursor-not-allowed shadow-none"
              : usuarioCoincidente
              ? "bg-red-950/40 border border-red-500/30 text-red-300 cursor-not-allowed"
              : isComplete && !yaHaJugado && !submitting
              ? "bg-stone-800 text-white shadow-[0_10px_30px_rgba(40,36,32,0.2)] hover:bg-stone-700 hover-negro-brillante cursor-pointer"
              : "bg-white/30 border border-white/50 text-stone-400 cursor-not-allowed"
          }`}
        >
          {isDemo
            ? "Modo Demostración · Solo Lectura"
            : submitting
            ? "Sellando Apuesta..."
            : tienePagoPendiente
            ? `Pago Pendiente · Debes abonar ${mesPendienteTexto}`
            : usuarioCoincidente
            ? `Apuesta idéntica a ${usuarioCoincidente.nombre} (Debes cambiar un resultado)`
            : "Confirmar y Sellar Apuesta Oficial"}
        </button>

        <p className="text-xs text-stone-400 uppercase tracking-widest">
          {isDemo
            ? "Exploración de boleto habilitada (guardado oficial deshabilitado en cuenta demo)"
            : tienePagoPendiente
            ? `Abona ${mesPendienteTexto} para poder sellar tu apuesta`
            : usuarioCoincidente
            ? "Modifica cualquier pronóstico para poder sellar"
            : isComplete
            ? "12 pronósticos listos para el escrutinio"
            : "Completa todos los pronósticos para sellar"}
        </p>
      </section>

      {/* Modal / Cuadro Explicativo de la IA */}
      {mostrarModalIA && infoIA && (
        <div
          onClick={() => setMostrarModalIA(false)}
          className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-200"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white/95 backdrop-blur-2xl border border-white/80 rounded-3xl p-6 sm:p-10 max-w-3xl w-full max-h-[88vh] overflow-y-auto shadow-2xl space-y-6 relative"
          >
            {/* Cabecera del Modal */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-stone-200">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-stone-100 text-stone-700 border border-stone-200 inline-block mb-2">
                  ✨ {infoIA.fuente || "Inteligencia Artificial Quini-Perico"}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900">
                  Pronóstico Táctico con IA
                </h3>
                <p className="text-xs sm:text-sm text-stone-500 font-medium mt-1">
                  La Inteligencia Artificial ha examinado la racha, goles esperados (xG), factor campo y registros directos para proponer este boleto.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMostrarModalIA(false)}
                className="w-9 h-9 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-sm flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Resumen Táctico Global */}
            {infoIA.resumenIA && (
              <div className="p-4 rounded-2xl bg-stone-100/80 border border-stone-200 text-xs sm:text-sm text-stone-700 font-medium leading-relaxed italic">
                "{infoIA.resumenIA}"
              </div>
            )}

            {/* Desglose de los 6 Partidos */}
            <div className="space-y-3.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Justificación de los 6 Enfrentamientos
              </h4>

              <div className="space-y-3">
                {partidos.map((match, idx) => {
                  const key = `partido${idx + 1}`;
                  const pred = predictions[key] || { local: "-", visitante: "-" };
                  const detalle = infoIA.analisis?.[key];
                  const homeName = match.home || `Local ${idx + 1}`;
                  const awayName = match.away || `Visitante ${idx + 1}`;

                  return (
                    <div
                      key={key}
                      className="p-5 rounded-2xl bg-white border border-stone-200/90 shadow-xs space-y-3 hover:border-stone-400 transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-[10px] font-mono font-bold text-stone-400 uppercase shrink-0">
                            P0{idx + 1}
                          </span>
                          <span
                            className="text-xs sm:text-sm font-extrabold text-stone-900 break-words leading-snug"
                            title={`${homeName} vs ${awayName}`}
                          >
                            {homeName} <span className="text-stone-400 font-normal">vs</span> {awayName}
                          </span>
                        </div>


                        <div className="flex items-center gap-1.5 font-mono font-extrabold text-xs">
                          <span className="px-2.5 py-1 rounded-lg bg-stone-900 text-white shadow-xs">
                            {pred.local ?? "-"}
                          </span>
                          <span className="text-stone-400">:</span>
                          <span className="px-2.5 py-1 rounded-lg bg-stone-900 text-white shadow-xs">
                            {pred.visitante ?? "-"}
                          </span>
                        </div>
                      </div>

                      {/* Últimos 3 enfrentamientos directos (H2H) */}
                      {Array.isArray(detalle?.ultimos3Enfrentamientos) && detalle.ultimos3Enfrentamientos.length > 0 && (
                        <div className="space-y-1.5 bg-stone-50/80 rounded-xl p-3 border border-stone-200/60">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                            <span>⏮️</span>
                            <span>Últimas 3 veces que se enfrentaron (H2H):</span>
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {detalle.ultimos3Enfrentamientos.map((res, rIdx) => (
                              <span
                                key={rIdx}
                                className="text-[11px] font-semibold font-mono bg-white border border-stone-200/80 px-2.5 py-1 rounded-lg text-stone-800 shadow-2xs"
                              >
                                {res}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Análisis de última hora */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                          Análisis de última hora y dinámica:
                        </span>
                        <p className="text-xs text-stone-700 leading-relaxed font-normal">
                          {detalle?.analisisUltimaHora || detalle?.razon || `Análisis basado en la trayectoria de ${homeName} y ${awayName}.`}
                        </p>
                      </div>

                      {detalle?.tendencia && (
                        <div className="pt-1">
                          <span className="inline-block text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                            🎯 {detalle.tendencia}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pie del Modal con Acciones */}
            <div className="pt-4 border-t border-stone-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={cargandoIA}
                onClick={handleRellenarConIA}
                className="px-5 py-3 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
              >
                {cargandoIA ? "Analizando..." : "🔄 Regenerar con IA"}
              </button>

              <button
                type="button"
                onClick={() => setMostrarModalIA(false)}
                className="px-8 py-3 rounded-full bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold uppercase tracking-wider shadow-md transition-all cursor-pointer"
              >
                ✓ Aplicar y Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Estadísticas Reales (API-Sports V3) */}
      {mostrarModalStats && (
        <EstadisticasModal
          datos={modalStatsData}
          cargando={Boolean(cargandoStatsKey)}
          error={modalStatsError}
          onClose={() => {
            setMostrarModalStats(false);
            setModalStatsData(null);
            setModalStatsError(null);
          }}
          onReintentar={() => {
            if (partidoStatsActivo) {
              handleVerEstadisticas(
                partidoStatsActivo.home,
                partidoStatsActivo.away,
                partidoStatsActivo.key
              );
            }
          }}
        />
      )}
    </div>
  );
}

