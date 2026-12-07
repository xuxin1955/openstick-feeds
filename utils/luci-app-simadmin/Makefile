include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-simadmin
PKG_VERSION:=1.2.5
PKG_RELEASE:=2
PKG_LICENSE:=Proprietary
PKG_MAINTAINER:=local

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-simadmin
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=SimAdmin VoLTE/SMS service and LuCI page
  DEPENDS:=+luci-base +modemmanager +qmi-utils +curl
  PKGARCH:=all
endef

define Build/Compile
endef

define Package/luci-app-simadmin/install
	$(INSTALL_DIR) $(1)/opt/simadmin
	$(CP) ./root/opt/simadmin/. $(1)/opt/simadmin/
	$(INSTALL_BIN) ./root/opt/simadmin/simadmin $(1)/opt/simadmin/simadmin
	$(INSTALL_BIN) ./root/opt/simadmin/start.sh $(1)/opt/simadmin/start.sh
	$(INSTALL_DIR) $(1)/opt/simadmin/data
	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./root/etc/init.d/simadmin $(1)/etc/init.d/simadmin
	$(INSTALL_BIN) ./root/etc/init.d/simadmin-watchdog $(1)/etc/init.d/simadmin-watchdog
	$(INSTALL_BIN) ./root/etc/init.d/simadmin-imsd $(1)/etc/init.d/simadmin-imsd
	$(INSTALL_BIN) ./root/etc/init.d/simadmin-data $(1)/etc/init.d/simadmin-data
	$(INSTALL_BIN) ./root/etc/init.d/simadmin-nosim $(1)/etc/init.d/simadmin-nosim
	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) ./root/etc/uci-defaults/99-simadmin $(1)/etc/uci-defaults/99-simadmin
	$(INSTALL_BIN) ./root/etc/uci-defaults/99-simadmin-nosim-enable $(1)/etc/uci-defaults/99-simadmin-nosim-enable
	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) ./root/usr/bin/systemctl $(1)/usr/bin/systemctl
	$(INSTALL_BIN) ./root/usr/bin/nmcli $(1)/usr/bin/nmcli
	$(INSTALL_BIN) ./root/usr/bin/simadmin-watchdog $(1)/usr/bin/simadmin-watchdog
	$(INSTALL_BIN) ./root/usr/bin/simadmin-imsd $(1)/usr/bin/simadmin-imsd
	$(INSTALL_BIN) ./root/usr/bin/simadmin-data $(1)/usr/bin/simadmin-data
	$(INSTALL_BIN) ./root/usr/bin/simadmin-nosim $(1)/usr/bin/simadmin-nosim
	$(INSTALL_BIN) ./root/usr/bin/simadmin-simstate $(1)/usr/bin/simadmin-simstate
	$(INSTALL_DIR) $(1)/usr/sbin
	$(INSTALL_BIN) ./root/usr/sbin/udevadm $(1)/usr/sbin/udevadm
	$(INSTALL_DIR) $(1)/usr/libexec/simadmin
	$(INSTALL_BIN) ./root/usr/libexec/simadmin/qmicli-wrap $(1)/usr/libexec/simadmin/qmicli-wrap
	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/status/include
	$(INSTALL_DATA) ./htdocs/luci-static/resources/view/status/include/12_simadmin.js $(1)/www/luci-static/resources/view/status/include/12_simadmin.js
endef

define Package/luci-app-simadmin/postinst
#!/bin/sh
[ -n "$${IPKG_INSTROOT}" ] || {
	rm -f /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload 2>/dev/null
	chmod +x /opt/simadmin/simadmin /opt/simadmin/start.sh 2>/dev/null
	/etc/init.d/simadmin-data enable
	exit 0
}
endef

$(eval $(call BuildPackage,luci-app-simadmin))
