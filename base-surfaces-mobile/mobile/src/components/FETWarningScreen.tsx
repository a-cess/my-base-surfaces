import { Button } from '@transferwise/components';
import { InfoCircle } from '@transferwise/icons';
import { useLanguage } from '../context/Language';
import './FETWarningScreen.css';

type Props = {
  onProceed: () => void;
  onChangeToBankDetail: () => void;
};

export function FETWarningScreen({ onProceed, onChangeToBankDetail }: Props) {
  const { t } = useLanguage();

  return (
    <div className="fet-warning-screen">
      <div className="fet-warning-screen__content">
        <div className="fet-warning-screen__icon">
          <InfoCircle size={48} />
        </div>

        <h2 className="np-text-title-screen fet-warning-screen__title">
          {t('send.fetWarningTitle')}
        </h2>

        <p className="np-text-body-large fet-warning-screen__body">
          {t('send.fetWarningBody')}
        </p>
      </div>

      <div className="fet-warning-screen__actions">
        <Button
          v2
          size="lg"
          priority="primary"
          block
          onClick={onProceed}
        >
          {t('send.fetProceed')}
        </Button>

        <Button
          v2
          size="lg"
          priority="secondary-neutral"
          block
          onClick={onChangeToBankDetail}
        >
          {t('send.fetChangeToBankDetail')}
        </Button>
      </div>
    </div>
  );
}
