<?Php

/* This file is part of Jeedom.
 *
 * Jeedom is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * Jeedom is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Jeedom. If not, see <http://www.gnu.org/licenses/>.
 */

/* * ***************************Includes********************************* */
require_once dirname(__FILE__) . '/../../../../core/php/core.inc.php';

class consoWidget extends eqLogic {
	/*     * *************************Attributs****************************** */



	/*     * ***********************Methode static*************************** */
	public static function event() {
		die('event');
	}

	/*
	 * Fonction exécutée automatiquement toutes les minutes par Jeedom
	 public static function cron() {

	 }
	 */


	/*
	 * Fonction exécutée automatiquement toutes les heures par Jeedom
	 public static function cronHourly() {

	 }
	 */

	/*
	 * Fonction exécutée automatiquement tous les jours par Jeedom
	 public static function cronDayly() {

	 }
	 */



	/*     * *********************Méthodes d'instance************************* */

	public function preInsert() {
		$this->setIsEnable(1);
		$this->setIsVisible(1);
	}

	public function postInsert() {

		$this->setDisplay('width',"480px");
		$this->setDisplay('height',"370px");
		$this->setConfiguration('freq',0);
		$this->save();
	}

	public function preSave() {
	}

	public function postSave() {
		$refresh = $this->getCmd(null, 'refresh');
		if (!is_object($refresh)) {
			$refresh = new cmd();
			$refresh->setLogicalId('refresh');
			$refresh->setIsVisible(1);
			$refresh->setName(__('Rafraichir', __FILE__));
		}
		$refresh->setType('action');
		$refresh->setSubType('other');
		$refresh->setEqLogic_id($this->getId());
		$refresh->save();
	}


	public function preUpdate() {

	}

	public function postUpdate() {

	}

	public function preRemove() {

	}

	public function postRemove() {

	}

	public function widgetPossibility($_key = '', $_default = true) {
		return array('custom' => true);
	}


	/* Ancien affichage (page Jeedom complète dans un iframe/embed), conservé en secours au choix */
	public function getCodeIframe(){
		$debugConf = '';
		$ip = $_SERVER['HTTP_HOST'];
		$code = '';
		if (filter_var($ip, FILTER_VALIDATE_IP)) {
			$validate_ip = 'vrai';
		} else {
			$validate_ip = 'faux';
		}
		if (config::byKey('ProtocoleURL', 'consoWidget') == 1 and filter_var($ip, FILTER_VALIDATE_IP) == 0 and $ip == config::byKey('externalAddr')) {
			$chemin = network::getNetworkAccess('external');
			$rech = 'external';
		} elseif (config::byKey('ProtocoleURL', 'consoWidget') == 0 and filter_var($ip, FILTER_VALIDATE_IP) and $ip == config::byKey('internalAddr')) {
			$chemin = network::getNetworkAccess('internal');
			$rech = 'internal';
		} elseif (config::byKey('ProtocoleURL', 'consoWidget') == 0 and filter_var($ip, FILTER_VALIDATE_IP) == 0 and $ip == config::byKey('externalAddr')) {
			$chemin = network::getNetworkAccess('external');
			$rech = 'external';
		} elseif (config::byKey('ProtocoleURL', 'consoWidget') == 0 and filter_var($ip, FILTER_VALIDATE_IP) == 0 and $ip != config::byKey('externalAddr') and $ip != config::byKey('internalAddr')) {
			$chemin = 'http://'.$ip;
			$rech = 'manual';
		} else {
			$chemin = network::getNetworkAccess('auto');
			$rech = 'auto';
		}

		if (config::byKey('UseIframe', 'consoWidget') == 1) {
			if (config::byKey('modeDebug', 'consoWidget') == 1) {
				$code = '<div width="100%" height="10%" style="background-color: #262626; color: #acacac;">           DEBUG iframe: '. $chemin.'/index.php?v=d&m=consoWidget&p=widget&id='.$this->getConfiguration('idequip').'&widget='.$this->getConfiguration('type_consoWidget').' IP: '.$ip.' Adresse interne: '.config::byKey('internalAddr').' Adresse externe: '.config::byKey('externalAddr').' validate_ip: '.$validate_ip.' rech:'.$rech.'</div>
				<iframe width="100%" height="90%" src="'.$chemin.'/index.php?v=d&m=consoWidget&p=widget&id='.$this->getConfiguration('idequip').'&widget='.$this->getConfiguration('type_consoWidget').'" frameborder="0"></iframe>';
			} else {
				$code = ' <iframe width="100%" height="100%" src="'.$chemin.'/index.php?v=d&m=consoWidget&p=widget&id='.$this->getConfiguration('idequip').'&widget='.$this->getConfiguration('type_consoWidget').'" frameborder="0"></iframe>';
			}
		} else {
			if (config::byKey('modeDebug', 'consoWidget') == 1) {
				$code = '<div width="100%" height="10%" style="background-color: #262626; color: #acacac;">           DEBUG embed: '. $chemin.'/index.php?v=d&m=consoWidget&p=widget&id='.$this->getConfiguration('idequip').'&widget='.$this->getConfiguration('type_consoWidget').' IP: '.$ip.' Adresse interne: '.config::byKey('internalAddr').' Adresse externe: '.config::byKey('externalAddr').' validate_ip: '.$validate_ip.' rech:'.$rech.'</div>
				<embed width="100%" height="90%" src="'.$chemin.'/index.php?v=d&m=consoWidget&p=widget&id='.$this->getConfiguration('idequip').'&widget='.$this->getConfiguration('type_consoWidget').'" frameborder="0"></embed>';
			} else {
				$code = ' <embed width="100%" height="100%" src="'.$chemin.'/index.php?v=d&m=consoWidget&p=widget&id='.$this->getConfiguration('idequip').'&widget='.$this->getConfiguration('type_consoWidget').'" frameborder="0"></embed>';
			}
		}

		preg_match_all("/#cmd([0-9]+)#/", $code, $matches, PREG_SET_ORDER);
		foreach($matches as $match){
			$code = str_replace('#cmd'.$match[1].'#', cmd::byId($match[1])->toHtml(), $code);
		}
		return $code;
	}

	public function toHtml($_version = 'dashboard') {
		$replace = $this->preToHtml($_version, array(), true);

		if (!is_array($replace)) {
			return $replace;
		}
		$version = jeedom::versionAlias($_version);

		$replace['#eqLogic_class#'] = 'eqLogic_layout_default';
		$replace['#width#'] = $this->getDisplay('width', 'auto');
		$replace['#height#'] = $this->getDisplay('height', 'auto');
		$replace['#cmd#'] = $this->toHtmlCmd($_version,  false);
		$replace['#refresh_id#'] = $this->getCmd(null, 'Refresh')->getId();
		$replace['#timer#'] = ($this->getConfiguration('freq') > 0) ? 'setInterval(refresh'.$replace['#uid#'].','.$this->getConfiguration('freq').'000);' : '';
		$templ = getTemplate('core', $version, 'main', 'consoWidget');
		return $this->postToHtml($_version, template_replace($replace, $templ));
	}

	/* Affichage demandé : 'classique', 'moderne' ou 'iframe'. Le réglage de l'équipement prime sur celui du plugin */
	public function getAffichage() {
		$choix = $this->getConfiguration('affichage', '');
		if ($choix == '') {
			$choix = config::byKey('affichage', 'consoWidget', 'classique');
		}
		/* Sans réglage : tuiles d'origine, sans iframe */
		return in_array($choix, array('moderne', 'iframe')) ? $choix : 'classique';
	}

	private function getConso() {
		$conso = eqLogic::byId($this->getConfiguration('idequip'));
		return (is_object($conso) && $conso->getEqType_name() == 'conso') ? $conso : null;
	}

	/* Le design moderne est prévu pour l'électricité ; eau, gaz et fioul gardent les tuiles d'origine */
	private function isModerne($_version) {
		$conso = $this->getConso();
		return $this->getAffichage() == 'moderne' && jeedom::versionAlias($_version) == 'dashboard'
			&& $conso !== null && conso::getType($conso->getId()) == 'electricity';
	}

	/* En design moderne, les histogrammes partagent la tuile de graphNatif.js ; le type fixe la période et la vue de départ */
	public function isGraphNatif($_version = 'dashboard') {
		$type = $this->getConfiguration('type_consoWidget');
		return in_array($type, array(7, 8, 9, 10, 11, 12, 13, 15, 16)) && $this->isModerne($_version);
	}

	/* getResource.php, comme include_file : l'accès direct aux fichiers peut être refusé par le serveur web */
	private function urlFichier($_type, $_nom, $_plugin = 'consoWidget') {
		$file = 'plugins/'.$_plugin.'/desktop/'.$_type.'/'.$_nom.'.'.$_type;
		return 'core/php/getResource.php?file='.$file.'&md5='.md5_file(dirname(__FILE__).'/../../../../'.$file).'&lang='.translate::getLanguage();
	}

	/* Emplacement de la tuile et chargeur de tuiles.js. Aucune donnée n'est calculée ici */
	private function codeTuile($_moderne) {
		$type = (int) $this->getConfiguration('type_consoWidget');
		$conso = $this->getConso();
		if ($conso === null || $type < 1 || $type > 16) {
			return '<div style="padding:15px;">'.__('Choisissez un équipement Suivi Conso et un type de tuile dans la configuration du widget.', __FILE__).'</div>';
		}
		$rendus = array(1 => 'tableau', 2 => 'previsions', 3 => 'gauge', 4 => 'variation', 5 => 'jour', 6 => 'stats', 14 => 'dju');
		$rendu = isset($rendus[$type]) ? $rendus[$type] : 'histogramme';
		$moderne = $_moderne && $rendu != 'histogramme';
		$recent = version_compare(jeedom::version(), '4.4.0', '>=');
		$cron = cron::byClassAndFunction('conso', 'StartDeamon');
		$conf = array(
			'kind' => conso::getType($conso->getId()),
			'devise' => config::byKey('Devise', 'conso'),
			'synchro' => config::byKey('date_update_conso_jour', 'conso', date('d-m-Y H:i:s')),
			'dispTemp' => config::byKey('dispTemp', 'conso', false),
			'timezone' => config::byKey('timezone', 'core', '0'),
			'rafraichir' => is_object($cron) ? $cron->getDeamonSleepTime() : 60,
			'txtcolor' => $recent ? 'var(--link-color)' : 'var(--link-color) !important',
			'important' => $recent ? '' : '!important',
			'css' => $this->urlFichier('css', 'tuiles'),
			'classique' => $this->urlFichier('js', 'tuiles-classique'),
			'moderne' => $this->urlFichier('js', 'tuiles-moderne'),
			'bib' => $this->urlFichier('js', 'bib_graph', 'conso'),
		);
		return '<div class="conso-tuile" data-id="'.$conso->getId().'" data-type="'.$type.'" data-rendu="'.$rendu.'"
				data-style="'.($moderne ? 'moderne' : 'classique').'" data-conf="'.htmlspecialchars(json_encode($conf), ENT_QUOTES).'"></div>
			<script>
			(function() {
				if (window.consoTuiles) { window.consoTuiles.monter(); return; }
				if (document.getElementById("consoTuiles_js")) return;
				var js = document.createElement("script");
				js.id = "consoTuiles_js";
				js.src = "'.$this->urlFichier('js', 'tuiles').'";
				js.onerror = function() { js.remove(); };
				document.head.append(js);
			})();
			</script>';
	}

	/* Contenu de la tuile, utilisé à l'affichage et par la commande Rafraichir */
	public function getCode($_version = 'dashboard') {
		if ($this->getAffichage() == 'iframe') {
			return $this->getCodeIframe();
		}
		return $this->codeTuile($this->isModerne($_version));
	}

	/* Graphique moderne ; la tuile d'origine, cachée, prend le relais s'il ne peut pas s'afficher */
	private function toHtmlNatif($_top) {
		$type = (int) $this->getConfiguration('type_consoWidget');
		$periodes = array(7 => 'jours', 8 => 'semaines', 9 => 'mois', 10 => 'jours', 11 => 'semaines', 12 => 'mois', 13 => 'mois', 15 => 'annees', 16 => 'annees');
		$vues = array(10 => 'ht', 11 => 'ht', 12 => 'ht', 13 => 'euro', 16 => 'ht');
		/* Même règle que le plugin conso : un enfant dont "Application abonnement" est décoché n'a pas d'abonnement */
		$conso = $this->getConso();
		$avecAbo = !($conso !== null && $conso->getConfiguration('parent_id') && $conso->getConfiguration('abonnement') == "0");
		return ' <div class="conso-natif" data-abo="'.($avecAbo ? 1 : 0).'" data-id="'.$this->getConfiguration('idequip').'" data-type="'.$type.'"
				data-periode="'.$periodes[$type].'" data-mode="'.(isset($vues[$type]) ? $vues[$type] : 'kwh').'">
			<div class="code" style="position:absolute; top:'.$_top.'px;left:0px;right:0px;bottom:0px;">
			'.$this->codeTuile(false).'
			</div>
			<script>
			(function() {
				if (window.consoGraphNatif) { window.consoGraphNatif.monter(); return; }
				if (document.getElementById("consoGraphNatif_js")) return;
				var css = document.createElement("link"), js = document.createElement("script");
				css.rel = "stylesheet";
				css.href = "'.$this->urlFichier('css', 'graphNatif').'";
				js.id = "consoGraphNatif_js";
				js.src = "'.$this->urlFichier('js', 'graphNatif').'";
				js.onload = js.onerror = function() {
					if (window.consoGraphNatif) return;
					js.remove();
					css.remove();
					document.querySelectorAll(".conso-natif").forEach(function(natif) { natif.dataset.repli = "1"; });
					if (window.consoTuiles) window.consoTuiles.monter();
				};
				document.head.append(css, js);
			})();
			</script>
			</div> ';
	}

	public function toHtmlCmd($_version = 'dashboard', $transparent = false) {
		$top = $transparent ? 0 : 30;
		if ($this->isGraphNatif($_version)) {
			return $this->toHtmlNatif($top);
		}
		/* Le fond blanc n'est gardé que pour l'iframe : les tuiles intégrées suivent le thème Jeedom */
		$fond = ($this->getAffichage() == 'iframe') ? 'width:100%; height:100%; background-color: white; color: black;' : '';
		return ' <div class="code" style="position:absolute; top:'.$top.'px;left:0px;right:0px;bottom:0px; '.$fond.'">
			'.$this->getCode($_version).'
			</div> ';
	}
}

class consoWidgetCmd extends cmd {
	/*     * *************************Attributs****************************** */


	/*     * ***********************Methode static*************************** */


	/*     * *********************Methode d'instance************************* */

	/*
	 * Non obligatoire permet de demander de ne pas supprimer les commandes même si elles ne sont pas dans la nouvelle configuration de l'équipement envoyé en JS
	*/
	public function dontRemoveCmd() {
		if ($this->getLogicalId() == 'refresh') {
			return true;
		}
		return false;
	}


	public function execute($_options = array()) {
		if ($this->getLogicalId() == 'refresh') {
			return $this->getEqLogic()->getCode();
		}

	}


}

?>
