import { driver } from "driver.js";
import "driver.js/dist/driver.css";
import "~/styles/driver-tour.css";

const TOUR_KEY = "radar_tour_v1";

export function useProductTour() {
  const jaViuTour = () => typeof window !== "undefined" && !!localStorage.getItem(TOUR_KEY);

  const marcarComoVisto = () => {
    if (typeof window !== "undefined") localStorage.setItem(TOUR_KEY, "1");
  };

  const resetarTour = () => {
    if (typeof window !== "undefined") localStorage.removeItem(TOUR_KEY);
  };

  const startTour = (forcar = false) => {
    if (jaViuTour() && !forcar) return;

    const driverObj = driver({
      showProgress: true,
      animate: true,
      allowClose: true,
      overlayColor: "#050505",
      overlayOpacity: 0.85,
      stagePadding: 8,
      stageRadius: 0,
      popoverOffset: 12,
      nextBtnText: "PROXIMO",
      prevBtnText: "VOLTAR",
      doneBtnText: "ENTENDIDO",
      progressText: "{{current}} / {{total}}",
      onDestroyed: () => marcarComoVisto(),
      steps: [
        {
          popover: {
            title: "Bem-vindo ao Radar Eleitoral",
            description:
              "Sua central de inteligencia eleitoral. Transformamos dados publicos do TSE em decisoes estrategicas para sua campanha. Este tour leva menos de 2 minutos.",
            side: "over",
            align: "center",
          },
        },
        {
          element: "#tour-campanha-ativa",
          popover: {
            title: "Campanha Ativa",
            description:
              "Aqui aparece o candidato selecionado. Todos os dados e analises sao filtrados para esta campanha.",
            side: "right",
            align: "start",
          },
        },
        {
          element: "#tour-warroom",
          popover: {
            title: "War Room",
            description:
              "Central de alertas em tempo real. Movimentos do adversario, tendencias nas redes e eventos criticos aparecem aqui primeiro.",
            side: "right",
          },
        },
        {
          element: "#tour-dashboard",
          popover: {
            title: "Dashboard",
            description:
              "Visao geral da campanha: indices de oportunidade, cobertura territorial, performance e metas eleitorais.",
            side: "right",
          },
        },
        {
          element: "#tour-mapa",
          popover: {
            title: "Mapa Tatico",
            description:
              "Visualize o eleitorado por zona, bairro e secao eleitoral. Identifique onde estao seus votos e onde investir.",
            side: "right",
          },
        },
        {
          element: "#tour-ranking",
          popover: {
            title: "Ranking Territorial",
            description:
              "Quais territórios têm maior potencial eleitoral? O Radar classifica e prioriza automaticamente para voce.",
            side: "right",
          },
        },
        {
          element: "#tour-diagnostico",
          popover: {
            title: "Diagnostico",
            description:
              "Analise detalhada por zona eleitoral: perfil demografico, historico de votacao e potencial de crescimento.",
            side: "right",
          },
        },
        {
          element: "#tour-concorrencia",
          popover: {
            title: "Radar Concorrencia",
            description:
              "Monitoramento dos adversarios: onde eles crescem, quais territorios disputam e onde existe janela para voce avançar.",
            side: "right",
          },
        },
        {
          element: "#tour-simulador",
          popover: {
            title: "Simulador de Cenarios",
            description:
              "Teste decisoes antes de tomar. 'E se dobrarmos investimento na Zona Sul?' O Radar calcula o impacto estimado.",
            side: "right",
          },
        },
        {
          element: "#tour-copilot",
          popover: {
            title: "Pergunte ao Radar",
            description:
              "IA treinada com dados eleitorais. Pergunte qualquer coisa: 'Onde estao meus votos?', 'Qual tema priorizar?' O Radar responde com dados.",
            side: "right",
          },
        },
        {
          element: "#tour-relatorios",
          popover: {
            title: "Relatorio Executivo",
            description:
              "Exporta toda a inteligencia em PDF para apresentar para a equipe, coordenadores ou patrocinadores de campanha.",
            side: "right",
          },
        },
        {
          element: "#tour-btn-tour",
          popover: {
            title: "Replay do Tour",
            description:
              "A qualquer momento voce pode rever este guia clicando aqui. Bom trabalho — o Radar esta pronto para operar.",
            side: "top",
            align: "center",
          },
        },
      ],
    });

    driverObj.drive();
  };

  return { startTour, jaViuTour, resetarTour };
}
