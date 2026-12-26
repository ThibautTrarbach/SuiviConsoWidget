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


	public function getCode(){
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

		//log::add('consoWidget', 'debug','ici'.print_r($replace,1));
		if (!is_array($replace)) {
			return $replace;
		}
		$version = jeedom::versionAlias($_version);

		$replace['#eqLogic_class#'] = 'eqLogic_layout_default';
		$replace['#width#'] = $this->getDisplay('width', 'auto');
		$replace['#height#'] = $this->getDisplay('height', 'auto');
		$replace['#cmd#'] = $this->toHtmlCmd($_version,  false);
		$replace['#refresh_id#'] = $this->getCmd(null, 'Refresh')->getId();;
		$replace['#timer#'] = ($this->getConfiguration('freq') > 0) ? 'setInterval(refresh'.$replace['#uid#'].','.$this->getConfiguration('freq').'000);' : '';
			//$templ = getTemplate('core', $version, 'eqLogic');
		$templ = getTemplate('core', $version, 'main', 'consoWidget');
		return $this->postToHtml($_version, template_replace($replace, $templ));
	}

	/* Graphique natif : uniquement sur dashboard, pour "7 derniers jours" et un équipement électrique */
	public function isGraphNatif($_version = 'dashboard') {
		if (config::byKey('graphNatif', 'consoWidget') != 1 || jeedom::versionAlias($_version) != 'dashboard' || $this->getConfiguration('type_consoWidget') != 7) {
			return false;
		}
		$conso = eqLogic::byId($this->getConfiguration('idequip'));
		if (!is_object($conso) || $conso->getEqType_name() != 'conso' || !is_callable(array('conso', 'getType'))) {
			return false;
		}
		return conso::getType($conso->getId()) == 'electricity';
	}

	/* getResource.php, comme include_file : l'accès direct aux fichiers peut être refusé par le serveur web */
	private function urlGraphNatif($_type) {
		$file = 'desktop/'.$_type.'/graphNatif.'.$_type;
		return 'core/php/getResource.php?file=plugins/consoWidget/'.$file.'&md5='.md5_file(dirname(__FILE__).'/../../'.$file).'&lang='.translate::getLanguage();
	}

	/* Le cadre est émis sans src pour ne rien charger. S'il faut y revenir, son adresse est dans data-src.
	   Pas d'include_file pour le script : sans onerror, un échec bloquerait les scripts des tuiles suivantes */
	private function toHtmlNatif($_top) {
		return ' <div class="conso-natif" data-id="'.$this->getConfiguration('idequip').'">
			<div class="code" style="position:absolute; top:'.$_top.'px;left:0px;right:0px;bottom:0px; width:100%; height:100%; background-color: white; color: black;">
			'.str_replace(' src="', ' data-src="', $this->getCode()).'
			</div>
			<script>
			(function() {
				if (window.consoGraphNatif) { window.consoGraphNatif.monter(); return; }
				if (document.getElementById("consoGraphNatif_js")) return;
				var css = document.createElement("link"), js = document.createElement("script");
				css.rel = "stylesheet";
				css.href = "'.$this->urlGraphNatif('css').'";
				js.id = "consoGraphNatif_js";
				js.src = "'.$this->urlGraphNatif('js').'";
				js.onload = js.onerror = function() {
					if (window.consoGraphNatif) return;
					js.remove();
					css.remove();
					document.querySelectorAll(".conso-natif [data-src]").forEach(function(cadre) {
						var tuile = cadre.closest(".eqLogic-widget");
						if (tuile) tuile.dataset.conso = "1";
						cadre.setAttribute("src", cadre.getAttribute("data-src"));
						cadre.removeAttribute("data-src");
					});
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
		return ' <div class="code" style="position:absolute; top:'.$top.'px;left:0px;right:0px;bottom:0px; width:100%; height:100%; background-color: white; color: black;">
			'.$this->getCode().'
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
