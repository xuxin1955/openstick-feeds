include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-bt-audio
PKG_VERSION:=1.0.0
PKG_RELEASE:=1
PKG_LICENSE:=GPL-3.0
PKG_MAINTAINER:=local
PKG_BUILD_DIR:=$(BUILD_DIR)/$(PKG_NAME)
PKG_BUILD_DEPENDS:=luci-base/host

include $(INCLUDE_DIR)/package.mk

define Package/luci-app-bt-audio
  SECTION:=luci
  CATEGORY:=LuCI
  SUBMENU:=3. Applications
  TITLE:=Bluetooth Audio (A2DP) manager
  DEPENDS:=+luci-base +bluez-daemon +bluez-utils-btmon +pulseaudio-tools +pulseaudio-daemon-avahi +video-support +ffmpeg
  PKGARCH:=all
endef

define Package/luci-app-bt-audio/description
  Web UI to manage Bluetooth on this device: controller status,
  scan / pair / connect devices, A2DP playback and recording.
endef

define Build/Prepare
	mkdir -p $(PKG_BUILD_DIR)
	po2lmo ./po/zh_Hans/bt-audio.po $(PKG_BUILD_DIR)/bt-audio.zh-cn.lmo
endef

define Build/Configure
endef

define Build/Compile
endef

define Package/luci-app-bt-audio/install
	$(INSTALL_DIR) $(1)/usr/libexec
	$(INSTALL_BIN) ./root/usr/libexec/bt-audio $(1)/usr/libexec/bt-audio

	$(INSTALL_DIR) $(1)/usr/bin
	$(INSTALL_BIN) ./root/usr/bin/bt-autoagent $(1)/usr/bin/bt-autoagent

	$(INSTALL_DIR) $(1)/etc/init.d
	$(INSTALL_BIN) ./root/etc/init.d/bt-autoagent $(1)/etc/init.d/bt-autoagent

	$(INSTALL_DIR) $(1)/usr/share/luci/menu.d
	$(INSTALL_DATA) ./root/usr/share/luci/menu.d/luci-app-bt-audio.json $(1)/usr/share/luci/menu.d/luci-app-bt-audio.json

	$(INSTALL_DIR) $(1)/usr/share/rpcd/acl.d
	$(INSTALL_DATA) ./root/usr/share/rpcd/acl.d/luci-app-bt-audio.json $(1)/usr/share/rpcd/acl.d/luci-app-bt-audio.json

	$(INSTALL_DIR) $(1)/etc/uci-defaults
	$(INSTALL_BIN) ./root/etc/uci-defaults/99-pulseaudio-audio $(1)/etc/uci-defaults/99-pulseaudio-audio

	$(INSTALL_DIR) $(1)/etc/pulse/system.pa.d
	$(INSTALL_DATA) ./root/etc/pulse/system.pa.d/bluetooth.pa $(1)/etc/pulse/system.pa.d/bluetooth.pa

	$(INSTALL_DIR) $(1)/www/luci-static/resources/view/bt-audio
	$(INSTALL_DATA) ./htdocs/luci-static/resources/view/bt-audio/status.js $(1)/www/luci-static/resources/view/bt-audio/status.js

	$(INSTALL_DIR) $(1)/usr/lib/lua/luci/i18n
	$(INSTALL_DATA) $(PKG_BUILD_DIR)/bt-audio.zh-cn.lmo $(1)/usr/lib/lua/luci/i18n/bt-audio.zh-cn.lmo
endef

define Package/luci-app-bt-audio/postinst
#!/bin/sh
if [ -z "$${IPKG_INSTROOT}" ]; then
	/etc/init.d/bt-autoagent enable 2>/dev/null
	/etc/init.d/bt-autoagent start 2>/dev/null
	rm -f /tmp/luci-indexcache.*
	rm -rf /tmp/luci-modulecache/
	/etc/init.d/rpcd reload 2>/dev/null
fi
exit 0
endef

$(eval $(call BuildPackage,luci-app-bt-audio))
