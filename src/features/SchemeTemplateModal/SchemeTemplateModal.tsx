import {selectedSeatPriceAtom, selectedSectorAtom} from '@atoms/scheme';
import {
  appOverlayAtom,
  LEGACY_SCHEME_UI,
  schemeUiVersionAtom,
} from '@atoms/schemeUi';
import {sessionAtom, sessionOrderAtom, sessionOrderSchemesAtom} from '@atoms/session';
import {themeAtom} from '@atoms/theme';
import {SchemeControl} from '@components/SchemeControl';
import {ClickedElementType} from '@features/SchemeRenderer';
import {colors} from '@utils/const/colors';
import {getTextColor} from '@utils/getTextColor';
import {
  DIMMED_SECTOR_OPACITY,
  sectorFilterState,
} from '@utils/priceFilter';
import {setGroupColor, setSchemeColors} from '@utils/setSchemeColors';
import {useAtomValue, useSetAtom} from 'jotai';
import {ReactNode, useCallback, useMemo, useRef} from 'react';
import {IoClose} from 'react-icons/io5';
import Modal from 'react-modal';
import {ReactZoomPanPinchRef} from 'react-zoom-pan-pinch';

import styles from './SchemeTemplateModal.module.scss';
import {schemePressHandlerAtom} from "@atoms/scheme/schemePressHandler.atoms";
import {ESBOAreaClickAtom} from "@atoms/ESBO";

export type SchemeTemplateModalProps = {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
  scheme: ReactNode;
};

export const SchemeTemplateModal = ({
  isOpen,
  setIsOpen,
  scheme,
}: SchemeTemplateModalProps) => {
  const theme = useAtomValue(themeAtom);
  /**
   * В новой вёрстке шапка приложения больше не лежит поверх вебвью, и
   * отступ в 160px, которым модалка её обходила, стал пустотой сверху.
   */
  const isColumnUi = useAtomValue(schemeUiVersionAtom) > LEGACY_SCHEME_UI;
  /** Завеса общая с приложением: им же гасятся шапка и нижняя панель. */
  const appOverlay = useAtomValue(appOverlayAtom);
  const svgContainerRef = useRef<HTMLDivElement>(null);
  const sessionOrder = useAtomValue(sessionOrderAtom);
  const orderSchemes = useAtomValue(sessionOrderSchemesAtom)
  const selectedSeatPrice = useAtomValue(selectedSeatPriceAtom)
  const session = useAtomValue(sessionAtom)

  const setSelectedSector = useSetAtom(selectedSectorAtom);
  const onSchemePress = useSetAtom(schemePressHandlerAtom);
  const onESBOAreaClickPress = useSetAtom(ESBOAreaClickAtom);


  const handleCloseModal = useCallback(() => {
    setIsOpen(false);
  }, [setIsOpen]);

  const handleClick = useCallback(
   async (element: SVGElement, type: ClickedElementType) => {
      if (type === 'sector'  && element.dataset.status !== 'ordered') {
        const clickedSector = sessionOrder?.scheme?.sectors?.find(
          item => item.sectorId === element.id,
        );

        if (clickedSector) {
          setIsOpen(false);
          setTimeout(() => {
            setSelectedSector(clickedSector);
          }, 500);
        }
      }

      if(type === 'area') {

        if (session?.outerSessionId && element.dataset.sector) {
          await onESBOAreaClickPress(element.dataset.sector);
        }

        await onSchemePress(element);
        return;
      }
    },
    [onESBOAreaClickPress, onSchemePress, session?.outerSessionId, sessionOrder?.scheme?.sectors, setIsOpen, setSelectedSector],
  );

  const modalStyles: Modal.Styles = useMemo(
    () => ({
      content: {
        background: theme === 'dark' ? '#19242d' : colors.white,
        border: 'none',
        top: isColumnUi ? 16 : 160,
        left: 12,
        bottom: 100,
        right: 12,
        zIndex: 100,
        padding: 12,
        display: 'block',
        borderRadius: 12,
      },
      overlay: {
        background: (isColumnUi && appOverlay) || colors['extra-blur'],
      },
    }),
    [appOverlay, isColumnUi, theme],
  );

  const handleContentInit = useCallback(
    (ref: ReactZoomPanPinchRef) => {
      const svgElement = ref.instance.contentComponent?.children[0];

      if (svgElement) {
        setSchemeColors(svgElement, 'default');

        const sectorElements = svgElement?.querySelectorAll('[id^="sector_"]');
        const areasElements = svgElement?.querySelectorAll('[id^="area_"]');
        const allZones = [...Array.from(sectorElements || []), ...Array.from(areasElements || [])];

        allZones.forEach(elItem => {
          const isArea = elItem.id.startsWith('area_');

          if (isArea) {
            const areaScheme = orderSchemes.areas.get(elItem.id);
            if (!areaScheme) return;

            const soldCount = orderSchemes.orderItemsCount.get(elItem.id) || 0;
            const isFull = areaScheme.quantity !== null && soldCount >= areaScheme.quantity;

            if (!isFull) {
              /** Зона другой цены гаснет, как и на плане зала. */
              const filteredOut =
                !!selectedSeatPrice && selectedSeatPrice.color !== areaScheme.color;

              setGroupColor(
                elItem,
                filteredOut ? 'without-color' : 'default',
                'sector',
                areaScheme.color,
              );
              return;
            }
            
            setGroupColor(elItem, 'disabled', 'sector', colors.grey);
          } else {
            const existSector = sessionOrder?.scheme?.sectors?.find(item => item.sectorId === elItem.id);
            const allSeatsInSector = sessionOrder?.scheme?.seats?.filter(seat => seat.schemeSectorId === existSector?.id) || [];
            /** Тот же фильтр цены, что и на плане зала. */
            const state = existSector
              ? sectorFilterState(allSeatsInSector, orderSchemes.orderItems, selectedSeatPrice?.color)
              : 'disabled';

            if (elItem instanceof SVGElement) {
              elItem.style.opacity = state === 'dimmed' ? DIMMED_SECTOR_OPACITY : '';
            }

            setGroupColor(elItem, state === 'disabled' ? 'disabled' : 'default', 'sector');
          }
        });
      }
    },
    [orderSchemes.areas, orderSchemes.orderItems, orderSchemes.orderItemsCount, selectedSeatPrice, sessionOrder?.scheme?.seats, sessionOrder?.scheme?.sectors],
  );

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={handleCloseModal}
      style={modalStyles}>
      <div className={styles.header}>
        <div
          className={styles.title}
          style={{color: getTextColor(theme || 'light')}}>
          Выберите сектор
        </div>
        <IoClose
          onClick={handleCloseModal}
          size={24}
          color={getTextColor(theme || 'light')}
        />
      </div>
      <div
        className={styles.content}
        style={{background: theme === 'dark' ? colors.black : colors.white}}>
        <SchemeControl
          isInModal
          onInit={handleContentInit}
          svgContainerRef={svgContainerRef}
          scheme={scheme}
          onClick={handleClick}
          heightClass={isColumnUi ? styles.heightColumn : styles.height}
        />
      </div>
    </Modal>
  );
};
